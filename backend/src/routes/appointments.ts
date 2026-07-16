import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { HttpError, notFound } from "../http/errors.js";
import { withTransaction } from "../db/pool.js";
import type { ApiDependencies } from "../types/api.js";
import { shopIdFrom } from "./helpers.js";

const operationsRoles = ["owner", "admin", "service_advisor", "technician"] as const;
const advisorRoles = ["owner", "admin", "service_advisor"] as const;
const appointmentStates = ["planned", "confirmed", "arrived", "cancelled", "completed"] as const;
const appointmentInput = z.object({
  customerId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  assignedMembershipId: z.string().uuid().nullable().optional(),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }).nullable().optional(),
  reason: z.string().trim().min(2).max(2_000),
  state: z.enum(appointmentStates).default("planned"),
}).refine((value) => !value.endsAt || new Date(value.endsAt) > new Date(value.startsAt), "Bitiş zamanı başlangıçtan sonra olmalı.");
const appointmentPatch = z.object({
  assignedMembershipId: z.string().uuid().nullable().optional(),
  startsAt: z.string().datetime({ offset: true }).optional(),
  endsAt: z.string().datetime({ offset: true }).nullable().optional(),
  reason: z.string().trim().min(2).max(2_000).optional(),
  state: z.enum(appointmentStates).optional(),
}).refine((value) => Object.keys(value).length > 0, "En az bir alan gönderilmeli.");
const appointmentQuery = z.object({
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

interface AppointmentRow {
  id: string;
  starts_at: Date;
  ends_at: Date | null;
  reason: string;
  state: (typeof appointmentStates)[number];
  customer_id: string;
  customer_name: string;
  vehicle_id: string;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_plate: string;
  assigned_membership_id: string | null;
  technician_name: string | null;
}

const appointmentSelect = `
  SELECT appointments.id, appointments.starts_at, appointments.ends_at, appointments.reason, appointments.state,
    customers.id AS customer_id, customers.name AS customer_name,
    vehicles.id AS vehicle_id, vehicles.make AS vehicle_make, vehicles.model AS vehicle_model, vehicles.plate AS vehicle_plate,
    appointments.assigned_membership_id, technicians.display_name AS technician_name
  FROM appointments
  INNER JOIN customers ON customers.id = appointments.customer_id AND customers.shop_id = appointments.shop_id
  INNER JOIN vehicles ON vehicles.id = appointments.vehicle_id AND vehicles.shop_id = appointments.shop_id
  LEFT JOIN shop_memberships AS technician_memberships ON technician_memberships.id = appointments.assigned_membership_id AND technician_memberships.shop_id = appointments.shop_id
  LEFT JOIN app_users AS technicians ON technicians.id = technician_memberships.user_id
`;

function serializeAppointment(row: AppointmentRow) {
  return {
    id: row.id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    reason: row.reason,
    state: row.state,
    customer: { id: row.customer_id, name: row.customer_name },
    vehicle: { id: row.vehicle_id, make: row.vehicle_make, model: row.vehicle_model, plate: row.vehicle_plate },
    technician: row.assigned_membership_id ? { membershipId: row.assigned_membership_id, name: row.technician_name } : null,
  };
}

export async function registerAppointmentRoutes(app: FastifyInstance, dependencies: ApiDependencies): Promise<void> {
  app.get("/v1/shops/:shopId/appointments", async (request) => {
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, operationsRoles);
    const query = appointmentQuery.parse(request.query);
    const result = await dependencies.database.pool.query<AppointmentRow>(
      `${appointmentSelect}
       WHERE appointments.shop_id = $1
         AND ($2::TIMESTAMPTZ IS NULL OR appointments.starts_at >= $2)
         AND ($3::TIMESTAMPTZ IS NULL OR appointments.starts_at < $3)
         AND ($4::BOOLEAN = FALSE OR appointments.assigned_membership_id = $5)
       ORDER BY appointments.starts_at ASC
       LIMIT $6`,
      [shopId, query.from ?? null, query.to ?? null, actor.role === "technician", actor.membershipId, query.limit],
    );
    return { data: result.rows.map(serializeAppointment) };
  });

  app.post("/v1/shops/:shopId/appointments", async (request, reply) => {
    const shopId = shopIdFrom(request);
    await dependencies.requireActor(request, shopId, advisorRoles);
    const input = appointmentInput.parse(request.body);
    const ownership = await dependencies.database.pool.query<{ id: string }>(
      "SELECT id FROM vehicles WHERE shop_id = $1 AND id = $2 AND customer_id = $3 AND archived_at IS NULL",
      [shopId, input.vehicleId, input.customerId],
    );
    if (!ownership.rows[0]) notFound("Bu müşteriye ait araç bulunamadı.");
    if (input.assignedMembershipId) {
      const member = await dependencies.database.pool.query<{ id: string }>("SELECT id FROM shop_memberships WHERE shop_id = $1 AND id = $2 AND active = TRUE", [shopId, input.assignedMembershipId]);
      if (!member.rows[0]) notFound("Atanan ekip üyesi bulunamadı.");
    }
    const id = randomUUID();
    await dependencies.database.pool.query(
      `INSERT INTO appointments (id, shop_id, customer_id, vehicle_id, assigned_membership_id, starts_at, ends_at, reason, state)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [id, shopId, input.customerId, input.vehicleId, input.assignedMembershipId ?? null, input.startsAt, input.endsAt ?? null, input.reason, input.state],
    );
    const created = await dependencies.database.pool.query<AppointmentRow>(`${appointmentSelect} WHERE appointments.shop_id = $1 AND appointments.id = $2`, [shopId, id]);
    return reply.code(201).send({ data: serializeAppointment(created.rows[0]!) });
  });

  app.patch("/v1/shops/:shopId/appointments/:appointmentId", async (request) => {
    const params = z.object({ appointmentId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    await dependencies.requireActor(request, shopId, advisorRoles);
    const input = appointmentPatch.parse(request.body);
    const updated = await withTransaction(dependencies.database, async (client) => {
      const currentResult = await client.query<{ starts_at: Date; ends_at: Date | null }>(
        "SELECT starts_at, ends_at FROM appointments WHERE shop_id = $1 AND id = $2 FOR UPDATE",
        [shopId, params.appointmentId],
      );
      const current = currentResult.rows[0];
      if (!current) notFound("Randevu bulunamadı.");

      const startsAt = input.startsAt ? new Date(input.startsAt) : current.starts_at;
      const endsAt = Object.prototype.hasOwnProperty.call(input, "endsAt")
        ? (input.endsAt ? new Date(input.endsAt) : null)
        : current.ends_at;
      if (endsAt && endsAt <= startsAt) {
        throw new HttpError(400, "validation_error", "Bitiş zamanı başlangıçtan sonra olmalı.");
      }

      if (input.assignedMembershipId) {
        const member = await client.query<{ id: string }>(
          "SELECT id FROM shop_memberships WHERE shop_id = $1 AND id = $2 AND active = TRUE",
          [shopId, input.assignedMembershipId],
        );
        if (!member.rows[0]) notFound("Atanan ekip üyesi bulunamadı.");
      }

      await client.query(
        `
          UPDATE appointments
          SET assigned_membership_id = CASE WHEN $3::BOOLEAN THEN $4 ELSE assigned_membership_id END,
            starts_at = $5,
            ends_at = $6,
            reason = COALESCE($7, reason),
            state = COALESCE($8, state),
            updated_at = NOW()
          WHERE shop_id = $1 AND id = $2
        `,
        [shopId, params.appointmentId, Object.prototype.hasOwnProperty.call(input, "assignedMembershipId"), input.assignedMembershipId ?? null, startsAt, endsAt, input.reason ?? null, input.state ?? null],
      );
      const selected = await client.query<AppointmentRow>(`${appointmentSelect} WHERE appointments.shop_id = $1 AND appointments.id = $2`, [shopId, params.appointmentId]);
      return selected.rows[0]!;
    });
    return { data: serializeAppointment(updated) };
  });
}
