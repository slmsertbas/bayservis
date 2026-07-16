import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { conflict, forbidden, notFound } from "../http/errors.js";
import { withTransaction } from "../db/pool.js";
import { canTransitionWorkOrder, validNextStatuses } from "../services/lifecycle.js";
import { workOrderStatuses, type WorkOrderStatus } from "../types/domain.js";
import type { ApiDependencies } from "../types/api.js";
import { shopIdFrom } from "./helpers.js";

const advisorRoles = ["owner", "admin", "service_advisor"] as const;
const operationsRoles = ["owner", "admin", "service_advisor", "technician"] as const;
const listQuery = z.object({
  status: z.enum(workOrderStatuses).optional(),
  search: z.string().trim().min(1).max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
const createInput = z.object({
  customerId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  appointmentId: z.string().uuid().nullable().optional(),
  assignedMembershipId: z.string().uuid().nullable().optional(),
  complaint: z.string().trim().min(3).max(4_000),
  intakeMileageKm: z.number().int().min(0).max(9_999_999).nullable().optional(),
  promisedAt: z.string().datetime({ offset: true }).nullable().optional(),
});
const transitionInput = z.object({
  to: z.enum(workOrderStatuses),
  expectedVersion: z.number().int().min(1),
  note: z.string().trim().max(2_000).nullable().optional(),
});

interface WorkOrderRow {
  id: string;
  number: number;
  operational_status: WorkOrderStatus;
  row_version: number;
  complaint: string;
  intake_mileage_km: number | null;
  promised_at: Date | null;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  vehicle_id: string;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: number | null;
  vehicle_plate: string;
  assigned_membership_id: string | null;
  technician_name: string | null;
  quote_version_id: string | null;
  quote_status: string | null;
  quote_total_minor: number | null;
  created_at: Date;
  updated_at: Date;
}

function serializeWorkOrder(row: WorkOrderRow) {
  return {
    id: row.id,
    number: row.number,
    operationalStatus: row.operational_status,
    rowVersion: row.row_version,
    complaint: row.complaint,
    intakeMileageKm: row.intake_mileage_km,
    promisedAt: row.promised_at,
    customer: { id: row.customer_id, name: row.customer_name, phone: row.customer_phone },
    vehicle: {
      id: row.vehicle_id,
      make: row.vehicle_make,
      model: row.vehicle_model,
      modelYear: row.vehicle_year,
      plate: row.vehicle_plate,
    },
    technician: row.assigned_membership_id ? { membershipId: row.assigned_membership_id, name: row.technician_name } : null,
    quote: row.quote_version_id ? { versionId: row.quote_version_id, status: row.quote_status, totalMinor: row.quote_total_minor } : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const workOrderSelect = `
  SELECT work_orders.id, work_orders.number, work_orders.operational_status, work_orders.row_version,
    work_orders.complaint, work_orders.intake_mileage_km, work_orders.promised_at,
    customers.id AS customer_id, customers.name AS customer_name, customers.phone AS customer_phone,
    vehicles.id AS vehicle_id, vehicles.make AS vehicle_make, vehicles.model AS vehicle_model,
    vehicles.model_year AS vehicle_year, vehicles.plate AS vehicle_plate,
    work_orders.assigned_membership_id,
    technicians.display_name AS technician_name,
    latest_quote.id AS quote_version_id, latest_quote.status AS quote_status, latest_quote.total_minor AS quote_total_minor,
    work_orders.created_at, work_orders.updated_at
  FROM work_orders
  INNER JOIN customers ON customers.id = work_orders.customer_id AND customers.shop_id = work_orders.shop_id
  INNER JOIN vehicles ON vehicles.id = work_orders.vehicle_id AND vehicles.shop_id = work_orders.shop_id
  LEFT JOIN shop_memberships AS technician_memberships
    ON technician_memberships.id = work_orders.assigned_membership_id AND technician_memberships.shop_id = work_orders.shop_id
  LEFT JOIN app_users AS technicians ON technicians.id = technician_memberships.user_id
  LEFT JOIN LATERAL (
    SELECT quote_versions.id, quote_versions.status, quote_versions.total_minor
    FROM quotes
    INNER JOIN quote_versions ON quote_versions.quote_id = quotes.id AND quote_versions.shop_id = quotes.shop_id
    WHERE quotes.work_order_id = work_orders.id AND quotes.shop_id = work_orders.shop_id
    ORDER BY quote_versions.version_number DESC
    LIMIT 1
  ) AS latest_quote ON TRUE
`;

export async function registerWorkOrderRoutes(app: FastifyInstance, dependencies: ApiDependencies): Promise<void> {
  app.get("/v1/shops/:shopId/work-orders", async (request) => {
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, operationsRoles);
    const query = listQuery.parse(request.query);
    const search = query.search ? `%${query.search}%` : null;
    const result = await dependencies.database.pool.query<WorkOrderRow>(
      `${workOrderSelect}
       WHERE work_orders.shop_id = $1
         AND ($2::work_order_status IS NULL OR work_orders.operational_status = $2)
         AND ($3::TEXT IS NULL OR customers.name ILIKE $3 OR vehicles.plate ILIKE $3 OR work_orders.number::TEXT ILIKE $3)
         AND ($5::BOOLEAN = FALSE OR work_orders.assigned_membership_id = $6)
       ORDER BY work_orders.promised_at NULLS LAST, work_orders.created_at DESC
       LIMIT $4`,
      [shopId, query.status ?? null, search, query.limit, actor.role === "technician", actor.membershipId],
    );
    return { data: result.rows.map(serializeWorkOrder) };
  });

  app.post("/v1/shops/:shopId/work-orders", async (request, reply) => {
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, advisorRoles);
    const input = createInput.parse(request.body);
    const workOrder = await withTransaction(dependencies.database, async (client) => {
      const vehicle = await client.query<{ id: string }>(
        "SELECT id FROM vehicles WHERE shop_id = $1 AND id = $2 AND customer_id = $3 AND archived_at IS NULL FOR UPDATE",
        [shopId, input.vehicleId, input.customerId],
      );
      if (!vehicle.rows[0]) notFound("Bu müşteriye ait araç bulunamadı.");

      if (input.assignedMembershipId) {
        const membership = await client.query<{ id: string }>(
          "SELECT id FROM shop_memberships WHERE shop_id = $1 AND id = $2 AND active = TRUE",
          [shopId, input.assignedMembershipId],
        );
        if (!membership.rows[0]) notFound("Atanan ekip üyesi bulunamadı.");
      }

      if (input.appointmentId) {
        const appointment = await client.query<{ id: string }>(
          "SELECT id FROM appointments WHERE shop_id = $1 AND id = $2 AND customer_id = $3 AND vehicle_id = $4 FOR UPDATE",
          [shopId, input.appointmentId, input.customerId, input.vehicleId],
        );
        if (!appointment.rows[0]) notFound("Randevu bulunamadı.");
      }

      await client.query("INSERT INTO shop_counters (shop_id) VALUES ($1) ON CONFLICT (shop_id) DO NOTHING", [shopId]);
      const counter = await client.query<{ number: number }>(
        `UPDATE shop_counters
         SET next_work_order_number = next_work_order_number + 1, updated_at = NOW()
         WHERE shop_id = $1
         RETURNING next_work_order_number - 1 AS number`,
        [shopId],
      );
      const number = counter.rows[0]?.number;
      if (!number) throw new Error("İş emri numarası ayrılamadı.");
      const id = randomUUID();
      await client.query(
        `
          INSERT INTO work_orders (
            id, shop_id, number, customer_id, vehicle_id, appointment_id, assigned_membership_id,
            complaint, intake_mileage_km, promised_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        `,
        [id, shopId, number, input.customerId, input.vehicleId, input.appointmentId ?? null, input.assignedMembershipId ?? null, input.complaint, input.intakeMileageKm ?? null, input.promisedAt ?? null],
      );
      await client.query(
        `INSERT INTO work_order_status_events (id, shop_id, work_order_id, from_status, to_status, actor_membership_id)
         VALUES ($1, $2, $3, NULL, 'planned', $4)`,
        [randomUUID(), shopId, id, actor.membershipId],
      );
      await client.query(
        `INSERT INTO activity_events (id, shop_id, entity_type, entity_id, event_type, actor_membership_id)
         VALUES ($1, $2, 'work_order', $3, 'work_order_created', $4)`,
        [randomUUID(), shopId, id, actor.membershipId],
      );
      const created = await client.query<WorkOrderRow>(`${workOrderSelect} WHERE work_orders.shop_id = $1 AND work_orders.id = $2`, [shopId, id]);
      return created.rows[0]!;
    });
    return reply.code(201).send({ data: serializeWorkOrder(workOrder) });
  });

  app.get("/v1/shops/:shopId/work-orders/:workOrderId", async (request) => {
    const params = z.object({ workOrderId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, operationsRoles);
    const result = await dependencies.database.pool.query<WorkOrderRow>(
      `${workOrderSelect} WHERE work_orders.shop_id = $1 AND work_orders.id = $2 AND ($3::BOOLEAN = FALSE OR work_orders.assigned_membership_id = $4)`,
      [shopId, params.workOrderId, actor.role === "technician", actor.membershipId],
    );
    const workOrder = result.rows[0];
    if (!workOrder) notFound("İş emri bulunamadı.");
    return { data: serializeWorkOrder(workOrder) };
  });

  app.post("/v1/shops/:shopId/work-orders/:workOrderId/transitions", async (request) => {
    const params = z.object({ workOrderId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, operationsRoles);
    const input = transitionInput.parse(request.body);
    const transition = await withTransaction(dependencies.database, async (client) => {
      const result = await client.query<{
        operational_status: WorkOrderStatus;
        row_version: number;
        assigned_membership_id: string | null;
      }>(
        "SELECT operational_status, row_version, assigned_membership_id FROM work_orders WHERE shop_id = $1 AND id = $2 FOR UPDATE",
        [shopId, params.workOrderId],
      );
      const workOrder = result.rows[0];
      if (!workOrder) notFound("İş emri bulunamadı.");
      if (actor.role === "technician" && workOrder.assigned_membership_id !== actor.membershipId) {
        forbidden("Teknisyen yalnızca kendisine atanmış iş emrini güncelleyebilir.");
      }
      if (workOrder.row_version !== input.expectedVersion) {
        conflict("İş emri başka bir kullanıcı tarafından güncellendi. Veriyi yenileyin.", { currentVersion: workOrder.row_version });
      }
      if (!canTransitionWorkOrder(workOrder.operational_status, input.to)) {
        conflict("Bu durum geçişine izin verilmiyor.", { from: workOrder.operational_status, allowed: validNextStatuses(workOrder.operational_status) });
      }
      if (input.to === "awaiting_approval") {
        conflict("İş emri, teklif müşteriye gönderildiğinde onay bekliyor durumuna geçer.");
      }
      if (input.to === "in_progress") {
        const latestQuote = await client.query<{ status: string }>(
          `SELECT quote_versions.status
           FROM quotes
           INNER JOIN quote_versions ON quote_versions.quote_id = quotes.id AND quote_versions.shop_id = quotes.shop_id
           WHERE quotes.shop_id = $1 AND quotes.work_order_id = $2
           ORDER BY quote_versions.version_number DESC
           LIMIT 1`,
          [shopId, params.workOrderId],
        );
        if (latestQuote.rows[0]?.status !== "approved") {
          conflict("İşleme başlamak için son teklif sürümünün tamamen onaylanması gerekir.");
        }
      }

      const updated = await client.query<{ row_version: number }>(
        `UPDATE work_orders
         SET operational_status = $3, row_version = row_version + 1, updated_at = NOW()
         WHERE shop_id = $1 AND id = $2 AND row_version = $4
         RETURNING row_version`,
        [shopId, params.workOrderId, input.to, input.expectedVersion],
      );
      const rowVersion = updated.rows[0]?.row_version;
      if (!rowVersion) conflict("İş emri başka bir kullanıcı tarafından güncellendi.");
      await client.query(
        `INSERT INTO work_order_status_events (id, shop_id, work_order_id, from_status, to_status, actor_membership_id, note)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [randomUUID(), shopId, params.workOrderId, workOrder.operational_status, input.to, actor.membershipId, input.note ?? null],
      );
      await client.query(
        `INSERT INTO activity_events (id, shop_id, entity_type, entity_id, event_type, actor_membership_id, metadata)
         VALUES ($1, $2, 'work_order', $3, 'work_order_status_changed', $4, $5::jsonb)`,
        [randomUUID(), shopId, params.workOrderId, actor.membershipId, JSON.stringify({ from: workOrder.operational_status, to: input.to })],
      );
      return { from: workOrder.operational_status, to: input.to, rowVersion };
    });
    return { data: transition };
  });
}
