import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import { FixedWindowRateLimiter } from "../src/http/fixed-window-rate-limit.js";
import { registerErrorHandler } from "../src/http/errors.js";
import { PublicApprovalRateLimiter } from "../src/routes/public-approval-rate-limit.js";
import { registerPublicApprovalRoutes } from "../src/routes/public-approvals.js";
import type { ApiDependencies } from "../src/types/api.js";

test("fixed-window limiter rejects the request after its budget and resets at the next window", () => {
  let now = 10_000;
  const limiter = new FixedWindowRateLimiter({ max: 2, windowMs: 60_000, capacity: 10, now: () => now });

  assert.deepEqual(limiter.consume("client"), { allowed: true });
  assert.deepEqual(limiter.consume("client"), { allowed: true });
  assert.deepEqual(limiter.consume("client"), { allowed: false, retryAfterSeconds: 60 });

  now += 60_000;
  assert.deepEqual(limiter.consume("client"), { allowed: true });
});

test("public approval client-IP budget is shared and independent per client", () => {
  const limiter = new PublicApprovalRateLimiter();
  for (let index = 0; index < 60; index += 1) {
    assert.deepEqual(limiter.consumeClientIp("203.0.113.10"), { allowed: true });
  }

  const rejected = limiter.consumeClientIp("203.0.113.10");
  assert.equal(rejected.allowed, false);
  if (!rejected.allowed) assert.equal(rejected.retryAfterSeconds >= 1, true);
  assert.deepEqual(limiter.consumeClientIp("203.0.113.11"), { allowed: true });
});

test("IPv4-mapped IPv6 addresses share the public approval client-IP budget", () => {
  const limiter = new PublicApprovalRateLimiter();
  for (let index = 0; index < 59; index += 1) {
    assert.deepEqual(limiter.consumeClientIp("::ffff:203.0.113.10"), { allowed: true });
  }
  assert.deepEqual(limiter.consumeClientIp("203.0.113.10"), { allowed: true });
  assert.equal(limiter.consumeClientIp("203.0.113.10").allowed, false);
});

test("public approval routes share the client-IP budget before validation and preserve privacy headers on 429", async () => {
  const app = Fastify();
  app.setErrorHandler(registerErrorHandler);
  await registerPublicApprovalRoutes(app, { database: {} } as ApiDependencies);

  const routes = [
    { method: "GET" as const, url: "/v1/public/approvals/not-a-token" },
    { method: "PUT" as const, url: "/v1/public/approvals/not-a-token/decisions" },
    { method: "POST" as const, url: "/v1/public/approvals/not-a-token/submit" },
  ];

  for (let index = 0; index < 60; index += 1) {
    const response = await app.inject(routes[index % routes.length]!);
    assert.equal(response.statusCode, 400);
  }

  const response = await app.inject(routes[0]!);
  assert.equal(response.statusCode, 429);
  assert.equal(response.headers["retry-after"] !== undefined, true);
  assert.equal(response.headers["cache-control"], "no-store, private");
  assert.equal(response.headers["referrer-policy"], "no-referrer");
  assert.equal(response.headers["x-content-type-options"], "nosniff");
  assert.equal(JSON.parse(response.body).error.code, "rate_limited");
  await app.close();
});

test("public approval onRequest limiter handles malformed JSON before Fastify parses the body", async () => {
  const app = Fastify();
  app.setErrorHandler(registerErrorHandler);
  await registerPublicApprovalRoutes(app, { database: {} } as ApiDependencies);
  const url = `/v1/public/approvals/${"a".repeat(32)}/decisions`;

  for (let index = 0; index < 60; index += 1) {
    const response = await app.inject({
      method: "PUT",
      url,
      headers: { "content-type": "application/json" },
      payload: "{",
    });
    assert.equal(response.statusCode, 400);
  }

  const response = await app.inject({
    method: "PUT",
    url,
    headers: { "content-type": "application/json" },
    payload: "{",
  });
  assert.equal(response.statusCode, 429);
  assert.equal(JSON.parse(response.body).error.code, "rate_limited");
  await app.close();
});

test("Fastify accepts forwarded client IPs only from the configured proxy range", async () => {
  const app = Fastify({ trustProxy: ["172.18.0.0/16"] });
  app.get("/ip", async (request) => ({ ip: request.ip }));

  const trusted = await app.inject({
    url: "/ip",
    remoteAddress: "172.18.0.2",
    headers: { "x-forwarded-for": "198.51.100.1, 203.0.113.10" },
  });
  assert.equal(JSON.parse(trusted.body).ip, "203.0.113.10");

  const untrusted = await app.inject({
    url: "/ip",
    remoteAddress: "198.51.100.2",
    headers: { "x-forwarded-for": "203.0.113.10" },
  });
  assert.equal(JSON.parse(untrusted.body).ip, "198.51.100.2");
  await app.close();
});
