import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { PoolClient } from "pg";
import { z } from "zod";
import { conflict, forbidden, notFound } from "../http/errors.js";
import { withTransaction } from "../db/pool.js";
import type { ApiDependencies } from "../types/api.js";
import { shopIdFrom } from "./helpers.js";

const operationsRoles = ["owner", "admin", "service_advisor", "technician"] as const;
const inspectionItemInput = z.object({
  title: z.string().trim().min(2).max(240),
  detail: z.string().trim().max(2_000).nullable().optional(),
  result: z.enum(["normal", "attention", "urgent"]).default("normal"),
  note: z.string().trim().max(2_000).nullable().optional(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
});
const createSessionInput = z.object({
  summaryNote: z.string().trim().max(4_000).nullable().optional(),
  items: z.array(inspectionItemInput).min(1).max(100),
});
const patchItemInput = z.object({
  result: z.enum(["normal", "attention", "urgent"]).optional(),
  note: z.string().trim().max(2_000).nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, "En az bir alan gönderilmeli.");
const completeSessionInput = z.object({ summaryNote: z.string().trim().max(4_000).nullable().optional() });

interface SessionRow {
  id: string;
  work_order_id: string;
  technician_membership_id: string;
  summary_note: string | null;
  completed_at: Date | null;
}

interface InspectionItemRow {
  id: string;
  title: string;
  detail: string | null;
  result: "normal" | "attention" | "urgent";
  note: string | null;
  sort_order: number;
}

function serializeInspectionSession(session: SessionRow, items: InspectionItemRow[]) {
  return {
    id: session.id,
    workOrderId: session.work_order_id,
    technicianMembershipId: session.technician_membership_id,
    summaryNote: session.summary_note,
    completedAt: session.completed_at,
    items: items.map((item) => ({
      id: item.id,
      title: item.title,
      detail: item.detail,
      result: item.result,
      note: item.note,
      sortOrder: item.sort_order,
    })),
  };
}

async function ensureInspectionAccess(
  dependencies: ApiDependencies,
  request: FastifyRequest,
  shopId: string,
  sessionId: string,
  client: PoolClient,
) {
  const actor = await dependencies.requireActor(request, shopId, operationsRoles);
  const session = await client.query<SessionRow>(
    "SELECT id, work_order_id, technician_membership_id, completed_at FROM inspection_sessions WHERE shop_id = $1 AND id = $2 FOR UPDATE",
    [shopId, sessionId],
  );
  const current = session.rows[0];
  if (!current) notFound("Kontrol oturumu bulunamadı.");
  if (actor.role === "technician" && current.technician_membership_id !== actor.membershipId) {
    forbidden("Teknisyen yalnızca kendi kontrol oturumunu güncelleyebilir.");
  }
  return { actor, session: current };
}

export async function registerInspectionRoutes(app: FastifyInstance, dependencies: ApiDependencies): Promise<void> {
  app.get("/v1/shops/:shopId/work-orders/:workOrderId/inspection-sessions", async (request) => {
    const params = z.object({ workOrderId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, operationsRoles);
    const sessionResult = await dependencies.database.pool.query<SessionRow>(
      `SELECT inspection_sessions.id, inspection_sessions.work_order_id,
        inspection_sessions.technician_membership_id, inspection_sessions.summary_note,
        inspection_sessions.completed_at
       FROM inspection_sessions
       INNER JOIN work_orders ON work_orders.id = inspection_sessions.work_order_id AND work_orders.shop_id = inspection_sessions.shop_id
       WHERE inspection_sessions.shop_id = $1
         AND inspection_sessions.work_order_id = $2
         AND ($3::BOOLEAN = FALSE OR inspection_sessions.technician_membership_id = $4)
       ORDER BY inspection_sessions.created_at DESC
       LIMIT 1`,
      [shopId, params.workOrderId, actor.role === "technician", actor.membershipId],
    );
    const session = sessionResult.rows[0];
    if (!session) return { data: null };
    const items = await dependencies.database.pool.query<InspectionItemRow>(
      `SELECT id, title, detail, result, note, sort_order
       FROM inspection_items
       WHERE shop_id = $1 AND inspection_session_id = $2
       ORDER BY sort_order ASC, created_at ASC`,
      [shopId, session.id],
    );
    return { data: serializeInspectionSession(session, items.rows) };
  });

  app.post("/v1/shops/:shopId/work-orders/:workOrderId/inspection-sessions", async (request, reply) => {
    const params = z.object({ workOrderId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, operationsRoles);
    const input = createSessionInput.parse(request.body);
    const session = await withTransaction(dependencies.database, async (client) => {
      const workOrder = await client.query<{ operational_status: string; assigned_membership_id: string | null }>(
        "SELECT operational_status, assigned_membership_id FROM work_orders WHERE shop_id = $1 AND id = $2 FOR UPDATE",
        [shopId, params.workOrderId],
      );
      const current = workOrder.rows[0];
      if (!current) notFound("İş emri bulunamadı.");
      if (actor.role === "technician" && current.assigned_membership_id !== actor.membershipId) {
        forbidden("Teknisyen yalnızca kendisine atanmış iş emri için kontrol başlatabilir.");
      }
      if (current.operational_status !== "vehicle_received" && current.operational_status !== "inspecting") {
        conflict("Kontrol yalnızca araç kabul edildi veya kontrol ediliyor durumunda başlatılabilir.");
      }
      const technicianMembershipId = actor.role === "technician" ? actor.membershipId : current.assigned_membership_id;
      if (!technicianMembershipId) {
        conflict("Kontrol başlatmadan önce iş emrine bir teknisyen atanmalı.");
      }
      const unfinished = await client.query<{ id: string }>(
        "SELECT id FROM inspection_sessions WHERE shop_id = $1 AND work_order_id = $2 AND completed_at IS NULL FOR UPDATE",
        [shopId, params.workOrderId],
      );
      if (unfinished.rows[0]) conflict("Bu iş emri için açık bir kontrol oturumu zaten var.");
      const id = randomUUID();
      await client.query(
        "INSERT INTO inspection_sessions (id, shop_id, work_order_id, technician_membership_id, summary_note) VALUES ($1, $2, $3, $4, $5)",
        [id, shopId, params.workOrderId, technicianMembershipId, input.summaryNote ?? null],
      );
      for (const [index, item] of input.items.entries()) {
        await client.query(
          `INSERT INTO inspection_items (id, shop_id, inspection_session_id, title, detail, result, note, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [randomUUID(), shopId, id, item.title, item.detail ?? null, item.result, item.note ?? null, item.sortOrder ?? index],
        );
      }
      if (current.operational_status === "vehicle_received") {
        await client.query("UPDATE work_orders SET operational_status = 'inspecting', row_version = row_version + 1, updated_at = NOW() WHERE shop_id = $1 AND id = $2", [shopId, params.workOrderId]);
        await client.query(
          `INSERT INTO work_order_status_events (id, shop_id, work_order_id, from_status, to_status, actor_membership_id)
           VALUES ($1, $2, $3, 'vehicle_received', 'inspecting', $4)`,
          [randomUUID(), shopId, params.workOrderId, actor.membershipId],
        );
      }
      await client.query(
        `INSERT INTO activity_events (id, shop_id, entity_type, entity_id, event_type, actor_membership_id)
         VALUES ($1, $2, 'inspection_session', $3, 'inspection_started', $4)`,
        [randomUUID(), shopId, id, actor.membershipId],
      );
      return { id, workOrderId: params.workOrderId };
    });
    return reply.code(201).send({ data: session });
  });

  app.patch("/v1/shops/:shopId/inspection-sessions/:sessionId/items/:itemId", async (request) => {
    const params = z.object({ sessionId: z.string().uuid(), itemId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    const input = patchItemInput.parse(request.body);
    const item = await withTransaction(dependencies.database, async (client) => {
      const access = await ensureInspectionAccess(dependencies, request, shopId, params.sessionId, client);
      if (access.session.completed_at) conflict("Tamamlanmış kontrol oturumu değiştirilemez.");
      const result = await client.query<{ id: string; result: string; note: string | null }>(
        `UPDATE inspection_items
         SET result = COALESCE($4, result),
           note = CASE WHEN $5::BOOLEAN THEN $6 ELSE note END,
           updated_at = NOW()
         WHERE shop_id = $1 AND inspection_session_id = $2 AND id = $3
         RETURNING id, result, note`,
        [shopId, params.sessionId, params.itemId, input.result ?? null, Object.prototype.hasOwnProperty.call(input, "note"), input.note ?? null],
      );
      const updated = result.rows[0];
      if (!updated) notFound("Kontrol kalemi bulunamadı.");
      return updated;
    });
    return { data: { id: item.id, result: item.result, note: item.note } };
  });

  app.post("/v1/shops/:shopId/inspection-sessions/:sessionId/complete", async (request) => {
    const params = z.object({ sessionId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    const input = completeSessionInput.parse(request.body ?? {});
    await withTransaction(dependencies.database, async (client) => {
      const access = await ensureInspectionAccess(dependencies, request, shopId, params.sessionId, client);
      if (access.session.completed_at) conflict("Kontrol oturumu zaten tamamlandı.");
      await client.query(
        `UPDATE inspection_sessions
         SET completed_at = NOW(),
           summary_note = CASE WHEN $3::BOOLEAN THEN $4 ELSE summary_note END,
           updated_at = NOW()
         WHERE shop_id = $1 AND id = $2`,
        [shopId, params.sessionId, Object.prototype.hasOwnProperty.call(input, "summaryNote"), input.summaryNote ?? null],
      );
      await client.query(
        `INSERT INTO activity_events (id, shop_id, entity_type, entity_id, event_type, actor_membership_id)
         VALUES ($1, $2, 'inspection_session', $3, 'inspection_completed', $4)`,
        [randomUUID(), shopId, params.sessionId, access.actor.membershipId],
      );
    });
    return { data: { id: params.sessionId, completed: true } };
  });
}
