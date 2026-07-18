import { z } from "zod";
import { isIP } from "node:net";

const supportedJwtAlgorithms = new Set([
  "RS256", "RS384", "RS512",
  "PS256", "PS384", "PS512",
  "ES256", "ES384", "ES512",
  "EdDSA",
]);

function parseTrustedProxyCidrs(value: string | undefined): string[] {
  if (!value) return [];

  return value.split(",").map((item) => item.trim()).map((item) => {
    const parts = item.split("/");
    const address = parts[0];
    const prefix = parts[1];
    const addressFamily = address ? isIP(address) : 0;
    if (!address || parts.length > 2 || addressFamily === 0) {
      throw new Error("TRUSTED_PROXY_CIDRS must contain literal IP addresses or CIDRs.");
    }

    if (address === "0.0.0.0" || address === "::") {
      throw new Error("TRUSTED_PROXY_CIDRS must not include unspecified or universal proxy ranges.");
    }

    const normalizedIpv6Address = addressFamily === 6
      ? new URL(`http://[${address}]`).hostname.slice(1, -1).toLowerCase()
      : undefined;
    if (normalizedIpv6Address?.startsWith("::ffff:")) {
      throw new Error("TRUSTED_PROXY_CIDRS must not include IPv4-mapped IPv6 proxy ranges.");
    }

    if (prefix === undefined) return address;
    if (!/^\d+$/.test(prefix)) {
      throw new Error("TRUSTED_PROXY_CIDRS must contain literal IP addresses or CIDRs.");
    }

    const prefixLength = Number(prefix);
    const maxPrefixLength = addressFamily === 4 ? 32 : 128;
    if (prefixLength === 0) {
      throw new Error("TRUSTED_PROXY_CIDRS must not include unspecified or universal proxy ranges.");
    }
    if (prefixLength > maxPrefixLength) {
      throw new Error("TRUSTED_PROXY_CIDRS must contain literal IP addresses or CIDRs.");
    }
    if (addressFamily === 6 && prefixLength <= 96) {
      throw new Error("TRUSTED_PROXY_CIDRS must not include broad IPv6 proxy ranges.");
    }
    return `${address}/${prefixLength}`;
  });
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().min(1).default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DATABASE_URL: z.string().min(1),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
  CORS_ORIGIN: z.string().url().optional(),
  APPROVAL_LINK_BASE_URL: z.string().url().optional(),
  TRUSTED_PROXY_CIDRS: z.string().trim().min(1).optional(),
  AUTH_MODE: z.enum(["development", "oidc"]).default("oidc"),
  AUTH_ISSUER: z.string().url().optional(),
  AUTH_AUDIENCE: z.string().min(1).optional(),
  AUTH_JWKS_URL: z.string().url().optional(),
  AUTH_JWT_ALGORITHMS: z.string().min(1).default("RS256"),
  AUTH_TOKEN_TYPE: z.string().trim().min(1).max(40).optional(),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  host: string;
  port: number;
  databaseUrl: string;
  databasePoolMax: number;
  corsOrigin: string | undefined;
  approvalLinkBaseUrl: string;
  trustedProxyCidrs: string[];
  auth: {
    mode: "development" | "oidc";
    issuer: string | undefined;
    audience: string | undefined;
    jwksUrl: string | undefined;
    algorithms: string[];
    tokenType: string | undefined;
  };
  logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
}

export function loadConfig(input: NodeJS.ProcessEnv = process.env): AppConfig {
  const env = envSchema.parse(input);
  const approvalLinkBaseUrl = env.APPROVAL_LINK_BASE_URL?.replace(/\/$/, "") ?? "http://localhost:3000/approval";
  const authAlgorithms = env.AUTH_JWT_ALGORITHMS.split(",").map((algorithm) => algorithm.trim()).filter(Boolean);
  const trustedProxyCidrs = parseTrustedProxyCidrs(env.TRUSTED_PROXY_CIDRS);

  if (env.NODE_ENV === "production" && env.AUTH_MODE !== "oidc") {
    throw new Error("AUTH_MODE=oidc is required when NODE_ENV=production.");
  }

  if (env.AUTH_MODE === "development" && (
    env.NODE_ENV !== "development" || !["127.0.0.1", "::1", "localhost"].includes(env.HOST)
  )) {
    throw new Error("Development authentication is only allowed with NODE_ENV=development on a loopback HOST.");
  }

  if (env.NODE_ENV === "production" && !env.APPROVAL_LINK_BASE_URL) {
    throw new Error("APPROVAL_LINK_BASE_URL is required when NODE_ENV=production.");
  }

  if (env.NODE_ENV === "production" && trustedProxyCidrs.length === 0) {
    throw new Error("TRUSTED_PROXY_CIDRS is required when NODE_ENV=production.");
  }

  if (env.NODE_ENV === "production" && new URL(approvalLinkBaseUrl).protocol !== "https:") {
    throw new Error("APPROVAL_LINK_BASE_URL must use HTTPS when NODE_ENV=production.");
  }

  if (env.NODE_ENV === "production" && env.CORS_ORIGIN) {
    const corsOrigin = new URL(env.CORS_ORIGIN);
    if (corsOrigin.protocol !== "https:" || corsOrigin.pathname !== "/" || corsOrigin.search || corsOrigin.hash) {
      throw new Error("CORS_ORIGIN must be an HTTPS origin without a path when NODE_ENV=production.");
    }
  }

  if (env.AUTH_MODE === "oidc" && (!env.AUTH_ISSUER || !env.AUTH_AUDIENCE || !env.AUTH_JWKS_URL)) {
    throw new Error("AUTH_ISSUER, AUTH_AUDIENCE, and AUTH_JWKS_URL are required for OIDC authentication.");
  }

  if (authAlgorithms.length === 0) {
    throw new Error("AUTH_JWT_ALGORITHMS must include at least one JWT signing algorithm.");
  }

  if (authAlgorithms.some((algorithm) => !supportedJwtAlgorithms.has(algorithm))) {
    throw new Error("AUTH_JWT_ALGORITHMS contains an unsupported signing algorithm.");
  }

  if (env.NODE_ENV === "production" && env.AUTH_MODE === "oidc" && (
    new URL(env.AUTH_ISSUER!).protocol !== "https:" || new URL(env.AUTH_JWKS_URL!).protocol !== "https:"
  )) {
    throw new Error("AUTH_ISSUER and AUTH_JWKS_URL must use HTTPS when NODE_ENV=production.");
  }

  return {
    nodeEnv: env.NODE_ENV,
    host: env.HOST,
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
    databasePoolMax: env.DATABASE_POOL_MAX,
    corsOrigin: env.CORS_ORIGIN,
    approvalLinkBaseUrl,
    trustedProxyCidrs,
    auth: {
      mode: env.AUTH_MODE,
      issuer: env.AUTH_ISSUER,
      audience: env.AUTH_AUDIENCE,
      jwksUrl: env.AUTH_JWKS_URL,
      algorithms: authAlgorithms,
      tokenType: env.AUTH_TOKEN_TYPE,
    },
    logLevel: env.LOG_LEVEL,
  };
}
