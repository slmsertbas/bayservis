import { randomBytes, randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { conflict, notFound } from "../http/errors.js";
import { withTransaction } from "../db/pool.js";
import { calculateQuoteTotals } from "../services/quotes.js";
import { quoteItemGroups, type QuoteItemInput, type QuoteVersionStatus } from "../types/domain.js";
import type { ApiDependencies } from "../types/api.js";
import { publicTokenDigest, shopIdFrom } from "./helpers.js";

const advisorRoles = ["owner", "admin", "service_advisor"] as const;
const quoteItemInput = z.object({
  group: z.enum(quoteItemGroups),
  included: z.boolean().default(true),
  title: z.string().trim().min(2).max(240),
  description: z.string().trim().max(4_000).nullable().optional(),
  laborMinor: z.number().int().min(0).max(9_000_000_000),
  partsMinor: z.number().int().min(0).max(9_000_000_000),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
});
const createQuoteInput = z.object({
  taxRateBps: z.number().int().min(0).max(10_000).optional(),
  items: z.array(quoteItemInput).min(1).max(100),
});
const sendQuoteInput = z.object({
  expiresInDays: z.number().int().min(1).max(30).default(7),
});

interface QuoteVersionRow {
  id: string;
  quote_id: string;
  work_order_id: string;
  version_number: number;
  status: QuoteVersionStatus;
  currency: string;
  tax_rate_bps: number;
  labor_minor: number;
  parts_minor: number;
  subtotal_minor: number;
  tax_minor: number;
  total_minor: number;
  sent_at: Date | null;
  approved_at: Date | null;
  created_at: Date;
}

interface QuoteLineRow {
  id: string;
  quote_version_id: string;
  item_group: QuoteItemInput["group"];
  included: boolean;
  title: string;
  description: string | null;
  labor_minor: number;
  parts_minor: number;
  sort_order: number;
}

function serializeQuoteVersion(row: QuoteVersionRow, items?: QuoteLineRow[]) {
  return {
    id: row.id,
    quoteId: row.quote_id,
    workOrderId: row.work_order_id,
    versionNumber: row.version_number,
    status: row.status,
    currency: row.currency,
    taxRateBps: row.tax_rate_bps,
    totals: {
      laborMinor: row.labor_minor,
      partsMinor: row.parts_minor,
      subtotalMinor: row.subtotal_minor,
      taxMinor: row.tax_minor,
      totalMinor: row.total_minor,
    },
    sentAt: row.sent_at,
    approvedAt: row.approved_at,
    createdAt: row.created_at,
    ...(items ? {
      items: items.map((item) => ({
        id: item.id,
        group: item.item_group,
        included: item.included,
        title: item.title,
        description: item.description,
        laborMinor: item.labor_minor,
        partsMinor: item.parts_minor,
        sortOrder: item.sort_order,
      })),
    } : {}),
  };
}

const quoteVersionColumns = `
  quote_versions.id, quote_versions.quote_id, quotes.work_order_id, quote_versions.version_number,
  quote_versions.status, quote_versions.currency, quote_versions.tax_rate_bps,
  quote_versions.labor_minor, quote_versions.parts_minor, quote_versions.subtotal_minor,
  quote_versions.tax_minor, quote_versions.total_minor, quote_versions.sent_at,
  quote_versions.approved_at, quote_versions.created_at
`;

const quoteVersionSelect = `
  SELECT ${quoteVersionColumns}
  FROM quote_versions
  INNER JOIN quotes ON quotes.id = quote_versions.quote_id AND quotes.shop_id = quote_versions.shop_id
`;

const quoteVersionWithWorkOrderSelect = `
  SELECT ${quoteVersionColumns}, work_orders.operational_status
  FROM quote_versions
  INNER JOIN quotes ON quotes.id = quote_versions.quote_id AND quotes.shop_id = quote_versions.shop_id
  INNER JOIN work_orders ON work_orders.id = quotes.work_order_id AND work_orders.shop_id = quotes.shop_id
`;

export async function registerQuoteRoutes(app: FastifyInstance, dependencies: ApiDependencies): Promise<void> {
  app.get("/v1/shops/:shopId/work-orders/:workOrderId/quote-versions", async (request) => {
    const params = z.object({ workOrderId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    await dependencies.requireActor(request, shopId, advisorRoles);
    const versions = await dependencies.database.pool.query<QuoteVersionRow>(
      `${quoteVersionSelect} WHERE quote_versions.shop_id = $1 AND quotes.work_order_id = $2 ORDER BY quote_versions.version_number DESC`,
      [shopId, params.workOrderId],
    );
    const items = await dependencies.database.pool.query<QuoteLineRow>(
      `SELECT id, quote_version_id, item_group, included, title, description, labor_minor, parts_minor, sort_order
       FROM quote_line_items
       WHERE shop_id = $1 AND quote_version_id = ANY($2::uuid[])
       ORDER BY sort_order ASC, created_at ASC`,
      [shopId, versions.rows.map((version) => version.id)],
    );
    const itemsByVersion = new Map<string, QuoteLineRow[]>();
    for (const item of items.rows) {
      const group = itemsByVersion.get(item.quote_version_id) ?? [];
      group.push(item);
      itemsByVersion.set(item.quote_version_id, group);
    }
    return { data: versions.rows.map((version) => serializeQuoteVersion(version, itemsByVersion.get(version.id) ?? [])) };
  });

  app.post("/v1/shops/:shopId/work-orders/:workOrderId/quote-versions", async (request, reply) => {
    const params = z.object({ workOrderId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, advisorRoles);
    const input = createQuoteInput.parse(request.body);
    const quoteVersion = await withTransaction(dependencies.database, async (client) => {
      const workOrder = await client.query<{ id: string }>("SELECT id FROM work_orders WHERE shop_id = $1 AND id = $2 FOR UPDATE", [shopId, params.workOrderId]);
      if (!workOrder.rows[0]) notFound("İş emri bulunamadı.");
      const shop = await client.query<{ currency: string; default_tax_rate_bps: number }>("SELECT currency, default_tax_rate_bps FROM shops WHERE id = $1 FOR UPDATE", [shopId]);
      const settings = shop.rows[0];
      if (!settings) notFound("Servis bulunamadı.");

      let quoteId: string;
      const existingQuote = await client.query<{ id: string }>("SELECT id FROM quotes WHERE shop_id = $1 AND work_order_id = $2 FOR UPDATE", [shopId, params.workOrderId]);
      if (existingQuote.rows[0]) {
        quoteId = existingQuote.rows[0].id;
      } else {
        quoteId = randomUUID();
        await client.query("INSERT INTO quotes (id, shop_id, work_order_id) VALUES ($1, $2, $3)", [quoteId, shopId, params.workOrderId]);
      }

      const latest = await client.query<{ version_number: number; status: QuoteVersionStatus }>(
        "SELECT version_number, status FROM quote_versions WHERE shop_id = $1 AND quote_id = $2 ORDER BY version_number DESC LIMIT 1 FOR UPDATE",
        [shopId, quoteId],
      );
      if (latest.rows[0]?.status === "draft" || latest.rows[0]?.status === "sent") {
        conflict("Mevcut teklif sürümü sonuçlanmadan yeni bir sürüm oluşturulamaz.");
      }

      const taxRateBps = input.taxRateBps ?? settings.default_tax_rate_bps;
      const totals = calculateQuoteTotals(input.items, taxRateBps);
      const id = randomUUID();
      const versionNumber = (latest.rows[0]?.version_number ?? 0) + 1;
      await client.query(
        `
          INSERT INTO quote_versions (
            id, shop_id, quote_id, version_number, currency, tax_rate_bps,
            labor_minor, parts_minor, subtotal_minor, tax_minor, total_minor, created_by_membership_id
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        `,
        [id, shopId, quoteId, versionNumber, settings.currency, taxRateBps, totals.laborMinor, totals.partsMinor, totals.subtotalMinor, totals.taxMinor, totals.totalMinor, actor.membershipId],
      );
      for (const [index, item] of input.items.entries()) {
        await client.query(
          `
            INSERT INTO quote_line_items (
              id, shop_id, quote_version_id, item_group, included, title, description,
              labor_minor, parts_minor, sort_order
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          `,
          [randomUUID(), shopId, id, item.group, item.included, item.title, item.description ?? null, item.laborMinor, item.partsMinor, item.sortOrder ?? index],
        );
      }
      await client.query(
        `INSERT INTO activity_events (id, shop_id, entity_type, entity_id, event_type, actor_membership_id, metadata)
         VALUES ($1, $2, 'quote_version', $3, 'quote_version_created', $4, $5::jsonb)`,
        [randomUUID(), shopId, id, actor.membershipId, JSON.stringify({ versionNumber })],
      );
      const created = await client.query<QuoteVersionRow>(`${quoteVersionSelect} WHERE quote_versions.shop_id = $1 AND quote_versions.id = $2`, [shopId, id]);
      return created.rows[0]!;
    });
    return reply.code(201).send({ data: serializeQuoteVersion(quoteVersion) });
  });

  app.post("/v1/shops/:shopId/quote-versions/:quoteVersionId/send", async (request) => {
    const params = z.object({ quoteVersionId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, advisorRoles);
    const input = sendQuoteInput.parse(request.body ?? {});
    const result = await withTransaction(dependencies.database, async (client) => {
      const versions = await client.query<QuoteVersionRow & { operational_status: string }>(
        `${quoteVersionWithWorkOrderSelect}
         WHERE quote_versions.shop_id = $1 AND quote_versions.id = $2
         FOR UPDATE`,
        [shopId, params.quoteVersionId],
      );
      const version = versions.rows[0];
      if (!version) notFound("Teklif sürümü bulunamadı.");
      if (version.status !== "draft" && version.status !== "sent") {
        conflict("Yalnızca taslak veya süresi dolmuş teklif sürümleri müşteriye gönderilebilir.");
      }
      if (version.status === "sent") {
        const activeLink = await client.query<{ id: string }>(
          `SELECT id
           FROM quote_approval_links
           WHERE shop_id = $1
             AND quote_version_id = $2
             AND revoked_at IS NULL
             AND submitted_at IS NULL
             AND expires_at > NOW()
           FOR UPDATE`,
          [shopId, version.id],
        );
        if (activeLink.rows[0]) {
          conflict("Bu teklif için halen geçerli bir müşteri onay bağlantısı var.");
        }
      }
      if (version.operational_status !== "inspecting" && version.operational_status !== "awaiting_approval") {
        conflict("Teklif göndermek için iş emri kontrol veya müşteri onayı aşamasında olmalı.");
      }
      if (version.operational_status === "inspecting") {
        const completedInspection = await client.query<{ id: string }>(
          `SELECT id
           FROM inspection_sessions
           WHERE shop_id = $1 AND work_order_id = $2 AND completed_at IS NOT NULL
           ORDER BY completed_at DESC
           LIMIT 1`,
          [shopId, version.work_order_id],
        );
        if (!completedInspection.rows[0]) {
          conflict("Teklif göndermeden önce araç kontrolü tamamlanmalı.");
        }
      }
      const items = await client.query<QuoteLineRow>(
        `SELECT id, quote_version_id, item_group, included, title, description, labor_minor, parts_minor, sort_order
         FROM quote_line_items WHERE shop_id = $1 AND quote_version_id = $2 ORDER BY sort_order ASC FOR UPDATE`,
        [shopId, version.id],
      );
      const includedItems = items.rows.filter((item) => item.included);
      if (includedItems.length === 0) conflict("Müşteriye göndermek için en az bir teklif kalemi seçilmeli.");

      const token = randomBytes(32).toString("base64url");
      const approvalLinkId = randomUUID();
      const expiresAt = new Date(Date.now() + input.expiresInDays * 86_400_000);
      await client.query(
        `UPDATE quote_versions SET status = 'sent', sent_at = NOW(), updated_at = NOW() WHERE shop_id = $1 AND id = $2`,
        [shopId, version.id],
      );
      await client.query(
        `INSERT INTO quote_approval_links (id, shop_id, quote_version_id, token_digest, expires_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [approvalLinkId, shopId, version.id, publicTokenDigest(token), expiresAt],
      );
      for (const item of includedItems) {
        await client.query(
          `INSERT INTO quote_approval_decisions (id, shop_id, approval_link_id, quote_line_item_id)
           VALUES ($1, $2, $3, $4)`,
          [randomUUID(), shopId, approvalLinkId, item.id],
        );
      }
      if (version.operational_status === "inspecting") {
        await client.query(
          "UPDATE work_orders SET operational_status = 'awaiting_approval', row_version = row_version + 1, updated_at = NOW() WHERE shop_id = $1 AND id = $2",
          [shopId, version.work_order_id],
        );
        await client.query(
          `INSERT INTO work_order_status_events (id, shop_id, work_order_id, from_status, to_status, actor_membership_id)
           VALUES ($1, $2, $3, 'inspecting', 'awaiting_approval', $4)`,
          [randomUUID(), shopId, version.work_order_id, actor.membershipId],
        );
      }
      await client.query(
        `INSERT INTO activity_events (id, shop_id, entity_type, entity_id, event_type, actor_membership_id)
         VALUES ($1, $2, 'quote_version', $3, 'quote_sent', $4)`,
        [randomUUID(), shopId, version.id, actor.membershipId],
      );
      return {
        approvalUrl: `${dependencies.config.approvalLinkBaseUrl}/${token}`,
        expiresAt,
        quoteVersionId: version.id,
      };
    });
    return { data: result };
  });

  app.post("/v1/shops/:shopId/quote-versions/:quoteVersionId/reopen", async (request) => {
    const params = z.object({ quoteVersionId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, advisorRoles);
    const reopened = await withTransaction(dependencies.database, async (client) => {
      const versionResult = await client.query<QuoteVersionRow>(
        `${quoteVersionSelect}
         WHERE quote_versions.shop_id = $1 AND quote_versions.id = $2
         FOR UPDATE`,
        [shopId, params.quoteVersionId],
      );
      const version = versionResult.rows[0];
      if (!version) notFound("Teklif sürümü bulunamadı.");
      if (version.status !== "sent") {
        conflict("Yalnızca gönderilmiş teklifler revizyon için yeniden açılabilir.");
      }
      const activeLink = await client.query<{ id: string }>(
        `SELECT id
         FROM quote_approval_links
         WHERE shop_id = $1
           AND quote_version_id = $2
           AND revoked_at IS NULL
           AND submitted_at IS NULL
           AND expires_at > NOW()
         FOR UPDATE`,
        [shopId, version.id],
      );
      if (activeLink.rows[0]) {
        conflict("Teklifi revize etmeden önce etkin müşteri onay bağlantısını iptal edin.");
      }
      await client.query(
        "UPDATE quote_versions SET status = 'superseded', updated_at = NOW() WHERE shop_id = $1 AND id = $2",
        [shopId, version.id],
      );
      await client.query(
        `INSERT INTO activity_events (id, shop_id, entity_type, entity_id, event_type, actor_membership_id)
         VALUES ($1, $2, 'quote_version', $3, 'quote_reopened_for_revision', $4)`,
        [randomUUID(), shopId, version.id, actor.membershipId],
      );
      return version;
    });
    return { data: { id: reopened.id, status: "superseded" } };
  });

  app.post("/v1/shops/:shopId/quote-versions/:quoteVersionId/revoke-approval-link", async (request) => {
    const params = z.object({ quoteVersionId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    const actor = await dependencies.requireActor(request, shopId, advisorRoles);
    const revoked = await withTransaction(dependencies.database, async (client) => {
      const result = await client.query<{ id: string }>(
        `UPDATE quote_approval_links
         SET revoked_at = NOW()
         WHERE shop_id = $1
           AND quote_version_id = $2
           AND revoked_at IS NULL
           AND expires_at > NOW()
         RETURNING id`,
        [shopId, params.quoteVersionId],
      );
      const link = result.rows[0];
      if (!link) conflict("İptal edilebilecek etkin bir müşteri onay bağlantısı bulunamadı.");
      await client.query(
        `INSERT INTO activity_events (id, shop_id, entity_type, entity_id, event_type, actor_membership_id)
         VALUES ($1, $2, 'quote_approval_link', $3, 'quote_approval_link_revoked', $4)`,
        [randomUUID(), shopId, link.id, actor.membershipId],
      );
      return link;
    });
    return { data: { id: revoked.id, revoked: true } };
  });
}
