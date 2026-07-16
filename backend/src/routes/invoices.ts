import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { conflict, notFound } from "../http/errors.js";
import { withTransaction } from "../db/pool.js";
import type { ApiDependencies } from "../types/api.js";
import { idempotencyKeyFrom, shopIdFrom } from "./helpers.js";

const advisorRoles = ["owner", "admin", "service_advisor"] as const;
const paymentInput = z.object({
  amountMinor: z.number().int().min(1).max(9_000_000_000),
  method: z.enum(["cash", "card", "bank_transfer", "other"]),
  reference: z.string().trim().max(240).nullable().optional(),
  paidAt: z.string().datetime({ offset: true }).optional(),
});
const invoiceListQuery = z.object({
  paymentStatus: z.enum(["draft", "unpaid", "partial", "paid"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

interface InvoiceRow {
  id: string;
  number: number;
  state: "draft" | "issued" | "void";
  currency: string;
  labor_minor: number;
  parts_minor: number;
  subtotal_minor: number;
  tax_minor: number;
  total_minor: number;
  paid_minor: number;
  issued_at: Date | null;
  customer_id: string;
  customer_name: string;
  work_order_id: string;
  work_order_number: number;
  created_at: Date;
}

function paymentStatus(row: InvoiceRow): "draft" | "unpaid" | "partial" | "paid" {
  if (row.state !== "issued") return "draft";
  if (row.paid_minor <= 0) return "unpaid";
  if (row.paid_minor >= row.total_minor) return "paid";
  return "partial";
}

function serializeInvoice(row: InvoiceRow) {
  return {
    id: row.id,
    number: row.number,
    state: row.state,
    paymentStatus: paymentStatus(row),
    currency: row.currency,
    totals: {
      laborMinor: row.labor_minor,
      partsMinor: row.parts_minor,
      subtotalMinor: row.subtotal_minor,
      taxMinor: row.tax_minor,
      totalMinor: row.total_minor,
      paidMinor: row.paid_minor,
      remainingMinor: Math.max(row.total_minor - row.paid_minor, 0),
    },
    customer: { id: row.customer_id, name: row.customer_name },
    workOrder: { id: row.work_order_id, number: row.work_order_number },
    issuedAt: row.issued_at,
    createdAt: row.created_at,
  };
}

const invoiceSelect = `
  SELECT invoices.id, invoices.number, invoices.state, invoices.currency,
    invoices.labor_minor, invoices.parts_minor, invoices.subtotal_minor, invoices.tax_minor, invoices.total_minor,
    COALESCE(SUM(payments.amount_minor), 0)::BIGINT AS paid_minor,
    invoices.issued_at, invoices.created_at,
    customers.id AS customer_id, customers.name AS customer_name,
    work_orders.id AS work_order_id, work_orders.number AS work_order_number
  FROM invoices
  INNER JOIN customers ON customers.id = invoices.customer_id AND customers.shop_id = invoices.shop_id
  INNER JOIN work_orders ON work_orders.id = invoices.work_order_id AND work_orders.shop_id = invoices.shop_id
  LEFT JOIN payments ON payments.invoice_id = invoices.id AND payments.shop_id = invoices.shop_id
`;
const invoiceGroupBy = `
  GROUP BY invoices.id, customers.id, customers.name, work_orders.id, work_orders.number
`;

export async function registerInvoiceRoutes(app: FastifyInstance, dependencies: ApiDependencies): Promise<void> {
  app.get("/v1/shops/:shopId/invoices", async (request) => {
    const shopId = shopIdFrom(request);
    await dependencies.requireActor(request, shopId, advisorRoles);
    const query = invoiceListQuery.parse(request.query);
    const result = await dependencies.database.pool.query<InvoiceRow>(
      `${invoiceSelect}
       WHERE invoices.shop_id = $1 AND invoices.state <> 'void'
       ${invoiceGroupBy}
       HAVING (
         $2::TEXT IS NULL
         OR ($2 = 'draft' AND invoices.state <> 'issued')
         OR ($2 = 'unpaid' AND invoices.state = 'issued' AND COALESCE(SUM(payments.amount_minor), 0) = 0)
         OR ($2 = 'partial' AND invoices.state = 'issued' AND COALESCE(SUM(payments.amount_minor), 0) > 0 AND COALESCE(SUM(payments.amount_minor), 0) < invoices.total_minor)
         OR ($2 = 'paid' AND invoices.state = 'issued' AND COALESCE(SUM(payments.amount_minor), 0) >= invoices.total_minor)
       )
       ORDER BY invoices.issued_at DESC NULLS LAST, invoices.created_at DESC
       LIMIT $3`,
      [shopId, query.paymentStatus ?? null, query.limit],
    );
    return { data: result.rows.map(serializeInvoice) };
  });

  app.post("/v1/shops/:shopId/work-orders/:workOrderId/invoices", async (request, reply) => {
    const params = z.object({ workOrderId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, advisorRoles);
    const invoice = await withTransaction(dependencies.database, async (client) => {
      const workOrder = await client.query<{ customer_id: string; operational_status: string }>(
        "SELECT customer_id, operational_status FROM work_orders WHERE shop_id = $1 AND id = $2 FOR UPDATE",
        [shopId, params.workOrderId],
      );
      const currentWorkOrder = workOrder.rows[0];
      if (!currentWorkOrder) notFound("İş emri bulunamadı.");
      if (!["in_progress", "waiting_parts", "ready_for_delivery", "completed"].includes(currentWorkOrder.operational_status)) {
        conflict("Fatura oluşturmak için iş emrinde onay sonrası işlem başlamış olmalı.");
      }
      const existing = await client.query<{ id: string }>(
        "SELECT id FROM invoices WHERE shop_id = $1 AND work_order_id = $2 AND state <> 'void' FOR UPDATE",
        [shopId, params.workOrderId],
      );
      if (existing.rows[0]) conflict("Bu iş emri için zaten bir fatura oluşturulmuş.");
      const quote = await client.query<{
        id: string;
        currency: string;
        tax_rate_bps: number;
        labor_minor: number;
        parts_minor: number;
        subtotal_minor: number;
        tax_minor: number;
        total_minor: number;
      }>(
        `
          SELECT quote_versions.id, quote_versions.currency, quote_versions.tax_rate_bps,
            quote_versions.labor_minor, quote_versions.parts_minor, quote_versions.subtotal_minor,
            quote_versions.tax_minor, quote_versions.total_minor
          FROM quotes
          INNER JOIN quote_versions ON quote_versions.quote_id = quotes.id AND quote_versions.shop_id = quotes.shop_id
          WHERE quotes.shop_id = $1 AND quotes.work_order_id = $2 AND quote_versions.status = 'approved'
          ORDER BY quote_versions.version_number DESC
          LIMIT 1
          FOR UPDATE
        `,
        [shopId, params.workOrderId],
      );
      const approvedQuote = quote.rows[0];
      if (!approvedQuote) conflict("Fatura oluşturmak için onaylanmış bir teklif sürümü gerekli.");
      const quoteLines = await client.query<{
        id: string;
        title: string;
        labor_minor: number;
        parts_minor: number;
        sort_order: number;
      }>(
        `SELECT id, title, labor_minor, parts_minor, sort_order
         FROM quote_line_items WHERE shop_id = $1 AND quote_version_id = $2 AND included = TRUE
         ORDER BY sort_order ASC FOR UPDATE`,
        [shopId, approvedQuote.id],
      );
      await client.query("INSERT INTO shop_counters (shop_id) VALUES ($1) ON CONFLICT (shop_id) DO NOTHING", [shopId]);
      const counter = await client.query<{ number: number }>(
        `UPDATE shop_counters
         SET next_invoice_number = next_invoice_number + 1, updated_at = NOW()
         WHERE shop_id = $1
         RETURNING next_invoice_number - 1 AS number`,
        [shopId],
      );
      const number = counter.rows[0]?.number;
      if (!number) throw new Error("Fatura numarası ayrılamadı.");
      const id = randomUUID();
      await client.query(
        `
          INSERT INTO invoices (
            id, shop_id, number, work_order_id, customer_id, approved_quote_version_id, currency,
            labor_minor, parts_minor, subtotal_minor, tax_minor, total_minor
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        `,
        [id, shopId, number, params.workOrderId, currentWorkOrder.customer_id, approvedQuote.id, approvedQuote.currency, approvedQuote.labor_minor, approvedQuote.parts_minor, approvedQuote.subtotal_minor, approvedQuote.tax_minor, approvedQuote.total_minor],
      );
      for (const line of quoteLines.rows) {
        await client.query(
          `INSERT INTO invoice_line_items (id, shop_id, invoice_id, quote_line_item_id, title, labor_minor, parts_minor, tax_rate_bps, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [randomUUID(), shopId, id, line.id, line.title, line.labor_minor, line.parts_minor, approvedQuote.tax_rate_bps, line.sort_order],
        );
      }
      await client.query(
        `INSERT INTO activity_events (id, shop_id, entity_type, entity_id, event_type, actor_membership_id)
         VALUES ($1, $2, 'invoice', $3, 'invoice_created', $4)`,
        [randomUUID(), shopId, id, actor.membershipId],
      );
      const created = await client.query<InvoiceRow>(`${invoiceSelect} WHERE invoices.shop_id = $1 AND invoices.id = $2 ${invoiceGroupBy}`, [shopId, id]);
      return created.rows[0]!;
    });
    return reply.code(201).send({ data: serializeInvoice(invoice) });
  });

  app.post("/v1/shops/:shopId/invoices/:invoiceId/issue", async (request) => {
    const params = z.object({ invoiceId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, advisorRoles);
    const invoice = await withTransaction(dependencies.database, async (client) => {
      const result = await client.query<{ state: string }>("SELECT state FROM invoices WHERE shop_id = $1 AND id = $2 FOR UPDATE", [shopId, params.invoiceId]);
      const current = result.rows[0];
      if (!current) notFound("Fatura bulunamadı.");
      if (current.state !== "draft") conflict("Yalnızca taslak faturalar düzenlenebilir.");
      await client.query("UPDATE invoices SET state = 'issued', issued_at = NOW(), updated_at = NOW() WHERE shop_id = $1 AND id = $2", [shopId, params.invoiceId]);
      await client.query(
        `INSERT INTO activity_events (id, shop_id, entity_type, entity_id, event_type, actor_membership_id)
         VALUES ($1, $2, 'invoice', $3, 'invoice_issued', $4)`,
        [randomUUID(), shopId, params.invoiceId, actor.membershipId],
      );
      const updated = await client.query<InvoiceRow>(`${invoiceSelect} WHERE invoices.shop_id = $1 AND invoices.id = $2 ${invoiceGroupBy}`, [shopId, params.invoiceId]);
      return updated.rows[0]!;
    });
    return { data: serializeInvoice(invoice) };
  });

  app.post("/v1/shops/:shopId/invoices/:invoiceId/payments", async (request, reply) => {
    const params = z.object({ invoiceId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, advisorRoles);
    const key = `payment:${params.invoiceId}:${idempotencyKeyFrom(request)}`;
    const input = paymentInput.parse(request.body);
    const result = await withTransaction(dependencies.database, async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`${shopId}:${key}`]);
      const replay = await client.query<{ response_status: number; response_body: unknown }>(
        "SELECT response_status, response_body FROM idempotency_keys WHERE shop_id = $1 AND key = $2 FOR UPDATE",
        [shopId, key],
      );
      if (replay.rows[0]) return { replay: true, status: replay.rows[0].response_status, body: replay.rows[0].response_body };

      const invoice = await client.query<{ state: string; total_minor: number }>(
        "SELECT state, total_minor FROM invoices WHERE shop_id = $1 AND id = $2 FOR UPDATE",
        [shopId, params.invoiceId],
      );
      const current = invoice.rows[0];
      if (!current) notFound("Fatura bulunamadı.");
      if (current.state !== "issued") conflict("Ödeme yalnızca düzenlenmiş bir fatura için kaydedilebilir.");
      const payments = await client.query<{ paid_minor: number }>("SELECT COALESCE(SUM(amount_minor), 0)::BIGINT AS paid_minor FROM payments WHERE shop_id = $1 AND invoice_id = $2", [shopId, params.invoiceId]);
      const alreadyPaid = payments.rows[0]?.paid_minor ?? 0;
      if (input.amountMinor > current.total_minor - alreadyPaid) {
        conflict("Ödeme tutarı faturanın kalan bakiyesini aşamaz.", { remainingMinor: current.total_minor - alreadyPaid });
      }
      const paymentId = randomUUID();
      await client.query(
        `INSERT INTO payments (id, shop_id, invoice_id, amount_minor, method, reference, paid_at, recorded_by_membership_id, idempotency_key)
         VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::timestamptz, NOW()), $8, $9)`,
        [paymentId, shopId, params.invoiceId, input.amountMinor, input.method, input.reference ?? null, input.paidAt ?? null, actor.membershipId, key],
      );
      const body = {
        id: paymentId,
        invoiceId: params.invoiceId,
        amountMinor: input.amountMinor,
        remainingMinor: current.total_minor - alreadyPaid - input.amountMinor,
      };
      await client.query(
        "INSERT INTO idempotency_keys (shop_id, key, response_status, response_body) VALUES ($1, $2, 201, $3::jsonb)",
        [shopId, key, JSON.stringify(body)],
      );
      await client.query(
        `INSERT INTO activity_events (id, shop_id, entity_type, entity_id, event_type, actor_membership_id)
         VALUES ($1, $2, 'payment', $3, 'payment_recorded', $4)`,
        [randomUUID(), shopId, paymentId, actor.membershipId],
      );
      return { replay: false, status: 201, body };
    });
    return reply.code(result.status).send({ data: result.body, replayed: result.replay });
  });
}
