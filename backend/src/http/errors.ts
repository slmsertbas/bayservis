import type { FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export function notFound(message = "Kayıt bulunamadı."): never {
  throw new HttpError(404, "not_found", message);
}

export function forbidden(message = "Bu işlem için yetkiniz yok."): never {
  throw new HttpError(403, "forbidden", message);
}

export function unauthorized(message = "Kimlik doğrulaması gerekli."): never {
  throw new HttpError(401, "unauthorized", message);
}

export function conflict(message: string, details?: unknown): never {
  throw new HttpError(409, "conflict", message, details);
}

export function tooManyRequests(retryAfterSeconds: number, message = "Çok fazla istek gönderildi. Lütfen kısa süre sonra tekrar deneyin."): never {
  throw new HttpError(429, "rate_limited", message, { retryAfterSeconds });
}

export function registerErrorHandler(error: Error, request: FastifyRequest, reply: FastifyReply): void {
  const requestId = request.id;

  if (error instanceof HttpError) {
    if (error.code === "rate_limited" && typeof error.details === "object" && error.details && "retryAfterSeconds" in error.details) {
      reply.header("Retry-After", String(error.details.retryAfterSeconds));
    }
    void reply.code(error.statusCode).send({ error: { code: error.code, message: error.message, details: error.details, requestId } });
    return;
  }

  if (error instanceof ZodError) {
    void reply.code(400).send({ error: { code: "validation_error", message: "İstek verisi geçerli değil.", details: error.flatten(), requestId } });
    return;
  }

  const statusCode = "statusCode" in error && typeof error.statusCode === "number" ? error.statusCode : undefined;
  if (statusCode && statusCode >= 400 && statusCode < 500) {
    const payloadTooLarge = statusCode === 413;
    void reply.code(statusCode).send({
      error: {
        code: payloadTooLarge ? "payload_too_large" : "validation_error",
        message: payloadTooLarge ? "İstek gövdesi çok büyük." : "İstek verisi geçerli değil.",
        requestId,
      },
    });
    return;
  }

  if ("code" in error && error.code === "23505") {
    void reply.code(409).send({ error: { code: "conflict", message: "Bu kayıt zaten mevcut.", requestId } });
    return;
  }

  request.log.error({ err: error, requestId }, "Unhandled API error");
  void reply.code(500).send({ error: { code: "internal_error", message: "Beklenmeyen bir hata oluştu.", requestId } });
}
