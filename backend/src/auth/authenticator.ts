import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import type { FastifyRequest } from "fastify";
import type { AppConfig } from "../config/env.js";
import type { Database } from "../db/pool.js";
import { forbidden, unauthorized } from "../http/errors.js";
import { userRoles, type UserRole } from "../types/domain.js";

export interface AuthenticatedActor {
  userId: string;
  membershipId: string;
  shopId: string;
  role: UserRole;
  subject: string;
}

interface Identity {
  subject: string;
}

interface MembershipRow {
  user_id: string;
  membership_id: string;
  shop_id: string;
  role: UserRole;
}

function authorizationToken(request: FastifyRequest): string {
  const header = request.headers.authorization;
  if (!header) unauthorized();
  const [scheme, token] = header.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) unauthorized("Geçerli bir Bearer erişim belirteci gerekli.");
  return token;
}

function isRole(value: string): value is UserRole {
  return (userRoles as readonly string[]).includes(value);
}

export function createAuthenticator(config: AppConfig, database: Database) {
  const jwks = config.auth.mode === "oidc" && config.auth.jwksUrl
    ? createRemoteJWKSet(new URL(config.auth.jwksUrl))
    : null;

  async function authenticateIdentity(request: FastifyRequest): Promise<Identity> {
    if (config.auth.mode === "development") {
      const subject = request.headers["x-bayservis-dev-sub"];
      if (typeof subject !== "string" || subject.length === 0) {
        unauthorized("Geliştirme ortamında x-bayservis-dev-sub üstbilgisi gerekli.");
      }
      return { subject };
    }

    if (!jwks || !config.auth.issuer || !config.auth.audience) {
      throw new Error("OIDC doğrulaması yapılandırılmamış.");
    }

    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(authorizationToken(request), jwks, {
        issuer: config.auth.issuer,
        audience: config.auth.audience,
        algorithms: config.auth.algorithms,
        requiredClaims: ["exp", "iat"],
        ...(config.auth.tokenType ? { typ: config.auth.tokenType } : {}),
      }));
    } catch {
      unauthorized("Geçerli bir Bearer erişim belirteci gerekli.");
    }
    if (!payload.sub) unauthorized("Erişim belirtecinde kullanıcı kimliği bulunmuyor.");
    return { subject: payload.sub };
  }

  return async function requireActor(request: FastifyRequest, shopId: string, allowedRoles?: readonly UserRole[]): Promise<AuthenticatedActor> {
    if (config.auth.mode === "development") {
      const headerShopId = request.headers["x-bayservis-dev-shop-id"];
      if (headerShopId !== shopId) forbidden("Geliştirme kimliği istenen servisle eşleşmiyor.");
    }

    const identity = await authenticateIdentity(request);
    const result = await database.pool.query<MembershipRow>(
      `
        SELECT users.id AS user_id, memberships.id AS membership_id, memberships.shop_id, memberships.role
        FROM app_users AS users
        INNER JOIN shop_memberships AS memberships ON memberships.user_id = users.id
        WHERE users.external_subject = $1 AND memberships.shop_id = $2 AND memberships.active = TRUE
        LIMIT 1
      `,
      [identity.subject, shopId],
    );
    const membership = result.rows[0];
    if (!membership) forbidden("Bu servise erişim yetkiniz yok.");
    if (!isRole(membership.role)) throw new Error("Geçersiz üyelik rolü veritabanından döndü.");
    if (allowedRoles && !allowedRoles.includes(membership.role)) forbidden();

    return {
      userId: membership.user_id,
      membershipId: membership.membership_id,
      shopId: membership.shop_id,
      role: membership.role,
      subject: identity.subject,
    };
  };
}
