import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { PoolClient } from "pg";
import { z } from "zod";
import { conflict, notFound } from "../http/errors.js";
import { withTransaction } from "../db/pool.js";
import { normalizePlate, shopIdFrom, slugify, uuidFrom } from "./helpers.js";
import type { ApiDependencies } from "../types/api.js";

const advisorRoles = ["owner", "admin", "service_advisor"] as const;
const customerInput = z.object({
  name: z.string().trim().min(2).max(160),
  phone: z.string().trim().min(5).max(40),
  email: z.string().trim().email().max(254).nullable().optional(),
  note: z.string().trim().max(4_000).nullable().optional(),
  slug: z.string().trim().min(2).max(90).regex(/^[a-z0-9-]+$/).optional(),
});
const customerPatch = customerInput.partial().refine((value) => Object.keys(value).length > 0, "En az bir alan gönderilmeli.");
const vehicleInput = z.object({
  plate: z.string().trim().min(3).max(20),
  make: z.string().trim().min(1).max(80),
  model: z.string().trim().min(1).max(80),
  modelYear: z.number().int().min(1900).max(2200).nullable().optional(),
  mileageKm: z.number().int().min(0).max(9_999_999).nullable().optional(),
  vinSuffix: z.string().trim().min(4).max(17).nullable().optional(),
});
const listQuery = z.object({
  search: z.string().trim().min(1).max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

interface CustomerRow {
  id: string;
  slug: string;
  name: string;
  phone: string;
  email: string | null;
  note: string | null;
  open_balance_minor: number;
  created_at: Date;
  updated_at: Date;
}

interface VehicleRow {
  id: string;
  plate: string;
  make: string;
  model: string;
  model_year: number | null;
  mileage_km: number | null;
  vin_suffix: string | null;
}

function serializeCustomer(row: CustomerRow) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    phone: row.phone,
    email: row.email,
    note: row.note,
    openBalanceMinor: row.open_balance_minor,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function serializeVehicle(row: VehicleRow) {
  return {
    id: row.id,
    plate: row.plate,
    make: row.make,
    model: row.model,
    modelYear: row.model_year,
    mileageKm: row.mileage_km,
    vinSuffix: row.vin_suffix,
  };
}

async function availableCustomerSlug(shopId: string, preferredSlug: string, client: PoolClient): Promise<string> {
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`${shopId}:customer-slug:${preferredSlug}`]);
  const existing = await client.query<{ slug: string }>(
    "SELECT slug FROM customers WHERE shop_id = $1 AND (slug = $2 OR slug LIKE $3)",
    [shopId, preferredSlug, `${preferredSlug}-%`],
  );
  const slugs = new Set(existing.rows.map((row) => row.slug));
  if (!slugs.has(preferredSlug)) return preferredSlug;
  for (let suffix = 2; suffix <= 10_000; suffix += 1) {
    const candidate = `${preferredSlug}-${suffix}`;
    if (!slugs.has(candidate)) return candidate;
  }
  throw new Error("Müşteri kısa adı oluşturulamadı.");
}

const customerWithBalanceSelect = `
  SELECT customers.id, customers.slug, customers.name, customers.phone, customers.email, customers.note,
    COALESCE((
      SELECT SUM(invoices.total_minor - COALESCE(payment_totals.paid_minor, 0))
      FROM invoices
      LEFT JOIN LATERAL (
        SELECT SUM(payments.amount_minor) AS paid_minor
        FROM payments
        WHERE payments.invoice_id = invoices.id AND payments.shop_id = invoices.shop_id
      ) AS payment_totals ON TRUE
      WHERE invoices.shop_id = customers.shop_id
        AND invoices.customer_id = customers.id
        AND invoices.state = 'issued'
    ), 0)::BIGINT AS open_balance_minor,
    customers.created_at, customers.updated_at
  FROM customers
`;

export async function registerCustomerRoutes(app: FastifyInstance, dependencies: ApiDependencies): Promise<void> {
  app.get("/v1/shops/:shopId/customers", async (request) => {
    const shopId = shopIdFrom(request);
    await dependencies.requireActor(request, shopId, advisorRoles);
    const query = listQuery.parse(request.query);
    const search = query.search ? `%${query.search}%` : null;
    const result = await dependencies.database.pool.query<CustomerRow>(
      `${customerWithBalanceSelect}
        WHERE customers.shop_id = $1
          AND customers.archived_at IS NULL
          AND ($2::TEXT IS NULL OR customers.name ILIKE $2 OR customers.phone ILIKE $2 OR customers.slug ILIKE $2)
        ORDER BY customers.name ASC
        LIMIT $3
      `,
      [shopId, search, query.limit],
    );
    return { data: result.rows.map(serializeCustomer) };
  });

  app.post("/v1/shops/:shopId/customers", async (request, reply) => {
    const shopId = shopIdFrom(request);
    await dependencies.requireActor(request, shopId, advisorRoles);
    const input = customerInput.parse(request.body);
    const customer = await withTransaction(dependencies.database, async (client) => {
      const baseSlug = input.slug ?? slugify(input.name);
      const slug = await availableCustomerSlug(shopId, baseSlug, client);
      if (input.slug && slug !== input.slug) {
        conflict("Bu müşteri kısa adı zaten kullanılıyor.");
      }
      const result = await client.query<CustomerRow>(
        `
          INSERT INTO customers (id, shop_id, slug, name, phone, email, note)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING id, slug, name, phone, email, note, 0::BIGINT AS open_balance_minor, created_at, updated_at
        `,
        [randomUUID(), shopId, slug, input.name, input.phone, input.email ?? null, input.note ?? null],
      );
      return result.rows[0]!;
    });
    return reply.code(201).send({ data: serializeCustomer(customer) });
  });

  app.get("/v1/shops/:shopId/customers/:customerId", async (request) => {
    const params = z.object({ customerId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    await dependencies.requireActor(request, shopId, advisorRoles);
    const customerResult = await dependencies.database.pool.query<CustomerRow>(
      `${customerWithBalanceSelect}
       WHERE customers.shop_id = $1 AND customers.id = $2 AND customers.archived_at IS NULL`,
      [shopId, params.customerId],
    );
    const customer = customerResult.rows[0];
    if (!customer) notFound("Müşteri bulunamadı.");
    const vehicles = await dependencies.database.pool.query<VehicleRow>(
      `SELECT id, plate, make, model, model_year, mileage_km, vin_suffix FROM vehicles WHERE shop_id = $1 AND customer_id = $2 AND archived_at IS NULL ORDER BY created_at DESC`,
      [shopId, params.customerId],
    );
    return { data: { ...serializeCustomer(customer), vehicles: vehicles.rows.map(serializeVehicle) } };
  });

  app.patch("/v1/shops/:shopId/customers/:customerId", async (request) => {
    const params = z.object({ customerId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    await dependencies.requireActor(request, shopId, advisorRoles);
    const input = customerPatch.parse(request.body);
    const result = await dependencies.database.pool.query<{ id: string }>(
      `
        UPDATE customers
        SET name = COALESCE($3, name),
          phone = COALESCE($4, phone),
          email = CASE WHEN $5::BOOLEAN THEN $6 ELSE email END,
          note = CASE WHEN $7::BOOLEAN THEN $8 ELSE note END,
          slug = COALESCE($9, slug),
          updated_at = NOW()
        WHERE shop_id = $1 AND id = $2 AND archived_at IS NULL
        RETURNING id
      `,
      [
        shopId,
        params.customerId,
        input.name ?? null,
        input.phone ?? null,
        Object.prototype.hasOwnProperty.call(input, "email"),
        input.email ?? null,
        Object.prototype.hasOwnProperty.call(input, "note"),
        input.note ?? null,
        input.slug ?? null,
      ],
    );
    if (!result.rows[0]) notFound("Müşteri bulunamadı.");
    const customer = await dependencies.database.pool.query<CustomerRow>(
      `${customerWithBalanceSelect}
       WHERE customers.shop_id = $1 AND customers.id = $2 AND customers.archived_at IS NULL`,
      [shopId, params.customerId],
    );
    return { data: serializeCustomer(customer.rows[0]!) };
  });

  app.post("/v1/shops/:shopId/customers/:customerId/vehicles", async (request, reply) => {
    const params = z.object({ customerId: z.string().uuid() }).parse(request.params);
    const shopId = shopIdFrom(request);
    await dependencies.requireActor(request, shopId, advisorRoles);
    const input = vehicleInput.parse(request.body);
    const customerId = uuidFrom(params.customerId, "customerId");
    const customer = await dependencies.database.pool.query<{ id: string }>(
      "SELECT id FROM customers WHERE shop_id = $1 AND id = $2 AND archived_at IS NULL",
      [shopId, customerId],
    );
    if (!customer.rows[0]) notFound("Müşteri bulunamadı.");
    const result = await dependencies.database.pool.query<VehicleRow>(
      `
        INSERT INTO vehicles (id, shop_id, customer_id, plate, normalized_plate, make, model, model_year, mileage_km, vin_suffix)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING id, plate, make, model, model_year, mileage_km, vin_suffix
      `,
      [randomUUID(), shopId, customerId, input.plate, normalizePlate(input.plate), input.make, input.model, input.modelYear ?? null, input.mileageKm ?? null, input.vinSuffix ?? null],
    );
    return reply.code(201).send({ data: serializeVehicle(result.rows[0]!) });
  });
}
