import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { conflict, notFound, tooManyRequests } from "../http/errors.js";
import { withTransaction } from "../db/pool.js";
import { publicTokenDigest } from "./helpers.js";
import type { ApiDependencies } from "../types/api.js";

const tokenParams = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{32,128}$/) });
const decisionInput = z.object({
  decisions: z.array(z.object({
    lineItemId: z.string().uuid(),
    decision: z.enum(["approved", "declined"]),
  })).min(1).max(100).refine((items) => new Set(items.map((item) => item.lineItemId)).size === items.length, "Aynı kalem birden fazla kez gönderilemez."),
});

interface ApprovalRow {
  id: string;
  shop_id: string;
  quote_version_id: string;
  expires_at: Date;
  viewed_at: Date | null;
  submitted_at: Date | null;
  outcome: "undecided" | "approved" | "declined";
  version_status: "draft" | "sent" | "approved" | "revision_requested" | "superseded";
  version_number: number;
  currency: string;
  tax_rate_bps: number;
  labor_minor: number;
  parts_minor: number;
  subtotal_minor: number;
  tax_minor: number;
  total_minor: number;
  shop_name: string;
  shop_phone: string | null;
  shop_address: string | null;
  customer_name: string;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: number | null;
  vehicle_plate: string;
  work_order_number: number;
  complaint: string;
}

interface ApprovalLineRow {
  id: string;
  item_group: string;
  title: string;
  description: string | null;
  labor_minor: number;
  parts_minor: number;
  decision: "undecided" | "approved" | "declined";
}

interface ApprovalRateLimitEntry {
  count: number;
  resetAt: number;
}

const approvalRateLimitWindowMs = 60_000;
const approvalRateLimitMax = 30;
const approvalRateLimitCapacity = 10_000;
const approvalGlobalRateLimitMax = 1_200;

const approvalSelect = `
  SELECT approval_links.id, approval_links.shop_id, approval_links.quote_version_id,
    approval_links.expires_at, approval_links.viewed_at, approval_links.submitted_at, approval_links.outcome,
    quote_versions.status AS version_status, quote_versions.version_number, quote_versions.currency,
    quote_versions.tax_rate_bps, quote_versions.labor_minor, quote_versions.parts_minor,
    quote_versions.subtotal_minor, quote_versions.tax_minor, quote_versions.total_minor,
    shops.name AS shop_name, shops.phone AS shop_phone, shops.address AS shop_address,
    customers.name AS customer_name, vehicles.make AS vehicle_make, vehicles.model AS vehicle_model,
    vehicles.model_year AS vehicle_year, vehicles.plate AS vehicle_plate,
    work_orders.number AS work_order_number, work_orders.complaint
  FROM quote_approval_links AS approval_links
  INNER JOIN quote_versions ON quote_versions.id = approval_links.quote_version_id AND quote_versions.shop_id = approval_links.shop_id
  INNER JOIN quotes ON quotes.id = quote_versions.quote_id AND quotes.shop_id = quote_versions.shop_id
  INNER JOIN work_orders ON work_orders.id = quotes.work_order_id AND work_orders.shop_id = quotes.shop_id
  INNER JOIN customers ON customers.id = work_orders.customer_id AND customers.shop_id = work_orders.shop_id
  INNER JOIN vehicles ON vehicles.id = work_orders.vehicle_id AND vehicles.shop_id = work_orders.shop_id
  INNER JOIN shops ON shops.id = approval_links.shop_id
`;

async function approvalForToken(client: PoolClient, token: string, lock = false): Promise<ApprovalRow> {
  const suffix = lock ? " FOR UPDATE OF approval_links, quote_versions" : "";
  const result = await client.query<ApprovalRow>(
    `${approvalSelect}
     WHERE approval_links.token_digest = $1
       AND approval_links.revoked_at IS NULL
       AND approval_links.expires_at > NOW()${suffix}`,
    [publicTokenDigest(token)],
  );
  const approval = result.rows[0];
  if (!approval) notFound("Onay bağlantısı geçersiz, süresi dolmuş veya iptal edilmiş.");
  return approval;
}

async function approvalLines(client: PoolClient, approval: ApprovalRow): Promise<ApprovalLineRow[]> {
  const result = await client.query<ApprovalLineRow>(
    `
      SELECT line_items.id, line_items.item_group, line_items.title, line_items.description,
        line_items.labor_minor, line_items.parts_minor, decisions.decision
      FROM quote_line_items AS line_items
      INNER JOIN quote_approval_decisions AS decisions
        ON decisions.quote_line_item_id = line_items.id AND decisions.approval_link_id = $2
      WHERE line_items.shop_id = $1 AND line_items.quote_version_id = $3 AND line_items.included = TRUE
      ORDER BY line_items.sort_order ASC, line_items.created_at ASC
    `,
    [approval.shop_id, approval.id, approval.quote_version_id],
  );
  return result.rows;
}

function serializeApproval(approval: ApprovalRow, lines: ApprovalLineRow[]) {
  return {
    service: { name: approval.shop_name, phone: approval.shop_phone, address: approval.shop_address },
    workOrder: {
      number: approval.work_order_number,
      complaint: approval.complaint,
      customerName: approval.customer_name,
      vehicle: {
        make: approval.vehicle_make,
        model: approval.vehicle_model,
        modelYear: approval.vehicle_year,
        plate: approval.vehicle_plate,
      },
    },
    quote: {
      versionNumber: approval.version_number,
      status: approval.version_status,
      currency: approval.currency,
      taxRateBps: approval.tax_rate_bps,
      totals: {
        laborMinor: approval.labor_minor,
        partsMinor: approval.parts_minor,
        subtotalMinor: approval.subtotal_minor,
        taxMinor: approval.tax_minor,
        totalMinor: approval.total_minor,
      },
      items: lines.map((line) => ({
        id: line.id,
        group: line.item_group,
        title: line.title,
        description: line.description,
        laborMinor: line.labor_minor,
        partsMinor: line.parts_minor,
        decision: line.decision,
      })),
    },
    approval: {
      expiresAt: approval.expires_at,
      viewedAt: approval.viewed_at,
      submittedAt: approval.submitted_at,
      outcome: approval.outcome === "declined" ? "revision_requested" : approval.outcome,
    },
  };
}

function setApprovalResponseHeaders(reply: FastifyReply): void {
  reply.header("Cache-Control", "no-store, private");
  reply.header("Referrer-Policy", "no-referrer");
  reply.header("X-Content-Type-Options", "nosniff");
}

export async function registerPublicApprovalRoutes(app: FastifyInstance, dependencies: ApiDependencies): Promise<void> {
  const rateLimits = new Map<string, ApprovalRateLimitEntry>();
  let globalRateLimit: ApprovalRateLimitEntry = { count: 0, resetAt: 0 };
  const checkRateLimit = (token: string) => {
    const now = Date.now();
    if (globalRateLimit.resetAt <= now) {
      globalRateLimit = { count: 0, resetAt: now + approvalRateLimitWindowMs };
    }
    if (globalRateLimit.count >= approvalGlobalRateLimitMax) {
      tooManyRequests(Math.max(1, Math.ceil((globalRateLimit.resetAt - now) / 1_000)));
    }
    globalRateLimit.count += 1;
    const key = publicTokenDigest(token);
    const existing = rateLimits.get(key);
    if (!existing || existing.resetAt <= now) {
      if (rateLimits.size >= approvalRateLimitCapacity) {
        const oldestKey = rateLimits.keys().next().value;
        if (oldestKey) rateLimits.delete(oldestKey);
      }
      rateLimits.set(key, { count: 1, resetAt: now + approvalRateLimitWindowMs });
      return;
    }
    if (existing.count >= approvalRateLimitMax) {
      tooManyRequests(Math.max(1, Math.ceil((existing.resetAt - now) / 1_000)));
    }
    existing.count += 1;
  };

  app.get("/v1/public/approvals/:token", async (request, reply) => {
    const { token } = tokenParams.parse(request.params);
    checkRateLimit(token);
    setApprovalResponseHeaders(reply);
    const response = await withTransaction(dependencies.database, async (client) => {
      const approval = await approvalForToken(client, token, true);
      await client.query("UPDATE quote_approval_links SET viewed_at = COALESCE(viewed_at, NOW()) WHERE id = $1", [approval.id]);
      const lines = await approvalLines(client, approval);
      return serializeApproval({ ...approval, viewed_at: approval.viewed_at ?? new Date() }, lines);
    });
    return { data: response };
  });

  app.put("/v1/public/approvals/:token/decisions", async (request, reply) => {
    const { token } = tokenParams.parse(request.params);
    checkRateLimit(token);
    setApprovalResponseHeaders(reply);
    const input = decisionInput.parse(request.body);
    const response = await withTransaction(dependencies.database, async (client) => {
      const approval = await approvalForToken(client, token, true);
      if (approval.submitted_at || approval.version_status !== "sent") {
        conflict("Bu teklif için müşteri kararı artık değiştirilemez.");
      }
      const allowed = await approvalLines(client, approval);
      const allowedIds = new Set(allowed.map((line) => line.id));
      if (input.decisions.some((decision) => !allowedIds.has(decision.lineItemId))) {
        conflict("Teklif dışında bir kalem için karar gönderildi.");
      }
      for (const decision of input.decisions) {
        await client.query(
          `UPDATE quote_approval_decisions
           SET decision = $3, decided_at = NOW(), updated_at = NOW()
           WHERE approval_link_id = $1 AND quote_line_item_id = $2`,
          [approval.id, decision.lineItemId, decision.decision],
        );
      }
      const lines = await approvalLines(client, approval);
      return serializeApproval(approval, lines);
    });
    return { data: response };
  });

  app.post("/v1/public/approvals/:token/submit", async (request, reply) => {
    const { token } = tokenParams.parse(request.params);
    checkRateLimit(token);
    setApprovalResponseHeaders(reply);
    const response = await withTransaction(dependencies.database, async (client) => {
      const approval = await approvalForToken(client, token, true);
      if (approval.submitted_at || approval.version_status !== "sent") {
        conflict("Bu teklif için karar zaten iletildi.");
      }
      const lines = await approvalLines(client, approval);
      if (lines.length === 0) conflict("Bu teklif için onaylanacak kalem bulunamadı.");
      if (lines.some((line) => line.decision === "undecided")) {
        conflict("Onayı göndermeden önce her teklif kalemi için karar verin.");
      }

      const approved = lines.every((line) => line.decision === "approved");
      const quoteStatus = approved ? "approved" : "revision_requested";
      await client.query(
        `UPDATE quote_approval_links
         SET submitted_at = NOW(), outcome = $2
         WHERE id = $1`,
        [approval.id, approved ? "approved" : "declined"],
      );
      await client.query(
        `UPDATE quote_versions
         SET status = $3, approved_at = CASE WHEN $3 = 'approved' THEN NOW() ELSE NULL END, updated_at = NOW()
         WHERE shop_id = $1 AND id = $2`,
        [approval.shop_id, approval.quote_version_id, quoteStatus],
      );
      await client.query(
        `INSERT INTO activity_events (id, shop_id, entity_type, entity_id, event_type)
         VALUES ($1, $2, 'quote_version', $3, $4)`,
        [randomUUID(), approval.shop_id, approval.quote_version_id, approved ? "quote_approved" : "quote_revision_requested"],
      );
      return { outcome: approved ? "approved" : "revision_requested", submittedAt: new Date() };
    });
    return { data: response };
  });
}
