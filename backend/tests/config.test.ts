import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../src/config/env.js";

const productionEnvironment = {
  NODE_ENV: "production",
  HOST: "0.0.0.0",
  PORT: "3001",
  DATABASE_URL: "postgres://user:password@postgres:5432/bayservis",
  AUTH_MODE: "oidc",
  AUTH_ISSUER: "https://issuer.example.com/",
  AUTH_AUDIENCE: "bayservis-api",
  AUTH_JWKS_URL: "https://issuer.example.com/.well-known/jwks.json",
  AUTH_JWT_ALGORITHMS: "RS256",
  APPROVAL_LINK_BASE_URL: "https://app.example.com/approval",
} as NodeJS.ProcessEnv;

test("production config requires secure OIDC and approval URLs", () => {
  assert.doesNotThrow(() => loadConfig(productionEnvironment));
  assert.throws(
    () => loadConfig({ ...productionEnvironment, AUTH_JWKS_URL: "http://issuer.example.com/jwks" }),
    /AUTH_ISSUER and AUTH_JWKS_URL must use HTTPS/,
  );
  assert.throws(
    () => loadConfig({ ...productionEnvironment, APPROVAL_LINK_BASE_URL: "http://app.example.com/approval" }),
    /APPROVAL_LINK_BASE_URL must use HTTPS/,
  );
  assert.throws(
    () => loadConfig({ ...productionEnvironment, CORS_ORIGIN: "http://app.example.com" }),
    /CORS_ORIGIN must be an HTTPS origin/,
  );
});

test("development header auth is only accepted on loopback", () => {
  const local = {
    NODE_ENV: "development",
    HOST: "127.0.0.1",
    DATABASE_URL: "postgres://user:password@localhost:5432/bayservis",
    AUTH_MODE: "development",
  } as NodeJS.ProcessEnv;
  assert.doesNotThrow(() => loadConfig(local));
  assert.throws(
    () => loadConfig({ ...local, HOST: "0.0.0.0" }),
    /Development authentication is only allowed/,
  );
});
