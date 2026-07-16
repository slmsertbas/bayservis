import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { notFound } from "../http/errors.js";
import type { ApiDependencies } from "../types/api.js";
import { shopIdFrom } from "./helpers.js";

const adminRoles = ["owner", "admin"] as const;
const settingsReadRoles = ["owner", "admin", "service_advisor"] as const;
const settingsPatch = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  phone: z.string().trim().min(5).max(40).nullable().optional(),
  address: z.string().trim().max(1_000).nullable().optional(),
  timeZone: z.string().trim().min(3).max(80).optional(),
  currency: z.string().trim().regex(/^[A-Z]{3}$/).optional(),
  defaultTaxRateBps: z.number().int().min(0).max(10_000).optional(),
  defaultLaborRateMinor: z.number().int().min(0).max(9_000_000_000).optional(),
  invoicePrefix: z.string().trim().min(1).max(30).optional(),
}).refine((value) => Object.keys(value).length > 0, "En az bir alan gönderilmeli.");

interface ShopRow {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  time_zone: string;
  currency: string;
  default_tax_rate_bps: number;
  default_labor_rate_minor: number;
  invoice_prefix: string;
}

function serializeShop(row: ShopRow) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    address: row.address,
    timeZone: row.time_zone,
    currency: row.currency,
    defaultTaxRateBps: row.default_tax_rate_bps,
    defaultLaborRateMinor: row.default_labor_rate_minor,
    invoicePrefix: row.invoice_prefix,
  };
}

export async function registerSettingsRoutes(app: FastifyInstance, dependencies: ApiDependencies): Promise<void> {
  app.get("/v1/shops/:shopId/settings", async (request) => {
    const shopId = shopIdFrom(request);
    await dependencies.requireActor(request, shopId, settingsReadRoles);
    const result = await dependencies.database.pool.query<ShopRow>(
      "SELECT id, name, phone, address, time_zone, currency, default_tax_rate_bps, default_labor_rate_minor, invoice_prefix FROM shops WHERE id = $1",
      [shopId],
    );
    const shop = result.rows[0];
    if (!shop) notFound("Servis bulunamadı.");
    return { data: serializeShop(shop) };
  });

  app.patch("/v1/shops/:shopId/settings", async (request) => {
    const shopId = shopIdFrom(request);
    await dependencies.requireActor(request, shopId, adminRoles);
    const input = settingsPatch.parse(request.body);
    const result = await dependencies.database.pool.query<ShopRow>(
      `
        UPDATE shops
        SET name = COALESCE($2, name),
          phone = CASE WHEN $3::BOOLEAN THEN $4 ELSE phone END,
          address = CASE WHEN $5::BOOLEAN THEN $6 ELSE address END,
          time_zone = COALESCE($7, time_zone),
          currency = COALESCE($8, currency),
          default_tax_rate_bps = COALESCE($9, default_tax_rate_bps),
          default_labor_rate_minor = COALESCE($10, default_labor_rate_minor),
          invoice_prefix = COALESCE($11, invoice_prefix),
          updated_at = NOW()
        WHERE id = $1
        RETURNING id, name, phone, address, time_zone, currency, default_tax_rate_bps, default_labor_rate_minor, invoice_prefix
      `,
      [shopId, input.name ?? null, Object.prototype.hasOwnProperty.call(input, "phone"), input.phone ?? null, Object.prototype.hasOwnProperty.call(input, "address"), input.address ?? null, input.timeZone ?? null, input.currency ?? null, input.defaultTaxRateBps ?? null, input.defaultLaborRateMinor ?? null, input.invoicePrefix ?? null],
    );
    const shop = result.rows[0];
    if (!shop) notFound("Servis bulunamadı.");
    return { data: serializeShop(shop) };
  });

  app.get("/v1/shops/:shopId/members", async (request) => {
    const shopId = shopIdFrom(request);
    await dependencies.requireActor(request, shopId, settingsReadRoles);
    const result = await dependencies.database.pool.query<{
      membership_id: string;
      role: string;
      active: boolean;
      user_id: string;
      display_name: string;
    }>(
      `SELECT memberships.id AS membership_id, memberships.role, memberships.active, users.id AS user_id, users.display_name
       FROM shop_memberships AS memberships
       INNER JOIN app_users AS users ON users.id = memberships.user_id
       WHERE memberships.shop_id = $1
       ORDER BY users.display_name ASC`,
      [shopId],
    );
    return { data: result.rows.map((member) => ({ membershipId: member.membership_id, userId: member.user_id, name: member.display_name, role: member.role, active: member.active })) };
  });
}
