import { createHash } from "node:crypto";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import { HttpError } from "../http/errors.js";

const uuidSchema = z.string().uuid();
const shopParamsSchema = z.object({ shopId: uuidSchema });

export function shopIdFrom(request: FastifyRequest): string {
  return shopParamsSchema.parse(request.params).shopId;
}

export function uuidFrom(value: unknown, name = "id"): string {
  try {
    return uuidSchema.parse(value);
  } catch {
    throw new HttpError(400, "validation_error", `${name} geçerli bir UUID olmalı.`);
  }
}

export function publicTokenDigest(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function normalizePlate(plate: string): string {
  return plate.toLocaleUpperCase("tr-TR").replace(/\s+/g, "").replace(/[^0-9A-ZÇĞİÖŞÜ]/g, "");
}

export function slugify(value: string): string {
  const transliterated = value
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ş/g, "s")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ö/g, "o");
  return transliterated.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 72) || "musteri";
}

export function idempotencyKeyFrom(request: FastifyRequest): string {
  const key = request.headers["idempotency-key"];
  if (typeof key !== "string" || key.length < 8 || key.length > 200) {
    throw new HttpError(400, "validation_error", "Idempotency-Key üstbilgisi en az 8 karakter olmalı.");
  }
  return key;
}
