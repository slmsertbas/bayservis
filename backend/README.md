# BayServis API

The BayServis API is a separate Fastify and PostgreSQL service for the operational MVP. It owns tenant-scoped customers, vehicles, appointments, work orders, inspections, quote approval links, invoices, and payments.

The Next.js frontend uses a same-origin server-side bridge and OIDC Authorization Code + PKCE. Until its OIDC provider, API origin, shop ID, and database are configured, live pages fail closed with a configuration state rather than showing fixture records.

## Local development

Use Node.js 22 or newer and a disposable PostgreSQL 16 database.

```bash
npm install
cp .env.example .env
npm run migrate
npm run bootstrap -- --shop-name "Demo Servis" --owner-sub dev-owner --owner-name "Demo Owner"
npm run dev
```

Development authentication requires both headers on staff endpoints:

```text
x-bayservis-dev-sub: dev-owner
x-bayservis-dev-shop-id: <bootstrap command shopId output>
```

`AUTH_MODE=development` is an explicit local-only mode: it requires `NODE_ENV=development` and a loopback host. It is rejected in production.

## Verification

```bash
npm run check
npm run build
npm test
```

## Database lifecycle

- Migrations are append-only. Never edit a migration that may have run in an environment; add a new migration instead.
- The runner holds a PostgreSQL advisory lock and records a SHA-256 checksum for every migration.
- The API does not migrate automatically on startup. Run `node dist/commands/migrate.js` as a distinct deployment step before routing traffic.
- `/readyz` verifies both the database connection and the latest migration. A fresh or outdated database remains unready.
- Run tenant bootstrap once after the first migration. It needs a real owner OIDC subject, shop name, and owner display name:

```bash
node dist/commands/bootstrap.js --shop-name "<shop name>" --owner-sub "<oidc subject>" --owner-name "<display name>" --owner-email "<email>"
```

Record the resulting `shopId` securely. It is required in staff API paths.

## Coolify deployment

Configure this as a Dockerfile application using:

- Repository: `https://github.com/slmsertbas/bayservis.git`
- Branch: the reviewed release branch merged to `main`
- Base directory / build context: `backend`
- Dockerfile: `Dockerfile`
- Internal port: `3001`
- Health check: `GET /readyz`

Set these runtime variables in Coolify, using the supplied private database connection value for `DATABASE_URL` rather than committing it:

```text
NODE_ENV=production
HOST=0.0.0.0
PORT=3001
DATABASE_URL=<Coolify private Postgres URL>
DATABASE_POOL_MAX=10
AUTH_MODE=oidc
TRUSTED_PROXY_CIDRS=<Coolify/Traefik source CIDR or IP, comma-separated when needed>
AUTH_ISSUER=<OIDC issuer URL>
AUTH_AUDIENCE=<OIDC audience>
AUTH_JWKS_URL=<OIDC JWKS URL>
AUTH_JWT_ALGORITHMS=RS256
# Optional only when the provider specifies an access-token type:
# AUTH_TOKEN_TYPE=at+jwt
APPROVAL_LINK_BASE_URL=https://<frontend-host>/approval
LOG_LEVEL=info
```

Set `CORS_ORIGIN=https://<frontend-host>` only when the browser calls this API directly. It can be omitted when the frontend uses a same-origin server-side proxy. `TRUSTED_PROXY_CIDRS` is required in production so Fastify accepts forwarded client IPs only from the confirmed Coolify/Traefik proxy network. Use its exact IPv4 source address or Docker CIDR; broad and IPv4-mapped IPv6 ranges are rejected. Do not use `true`, a generic hop count, or a caller-provided forwarded header; confirm that port 3001 has no direct public route and that Traefik overwrites inbound forwarded headers before setting this value.

All production public origins and OIDC issuer/JWKS URLs must use HTTPS. Access tokens must contain `exp` and `iat`; use the algorithm list and optional type only as specified by the chosen provider. Public approval routes have a bounded application-level `60 requests/minute/client IP` limiter, shared across their GET, decision, and submit endpoints, plus per-link and per-process global limits. It is intentionally per-process: configure exactly one Coolify replica until a shared limiter store is introduced.

Before the first service start, run the compiled migration command as a one-off or verified Coolify pre-deployment command:

```bash
node dist/commands/migrate.js
```

Then run bootstrap. Repeating it with the same shop name and owner subject returns the existing owner membership instead of creating a duplicate tenant. Do not expose PostgreSQL publicly and do not add its connection string to frontend or Vercel variables.

## API boundaries

- Staff endpoints are under `/v1/shops/:shopId/...` and require a valid membership for that shop.
- Public quote approval endpoints are under `/v1/public/approvals/:token`. Tokens are random, stored as SHA-256 digests, expire, and may be reissued only after an earlier link has expired or been revoked.
- To revise a sent quote, revoke its active approval link, call `POST /v1/shops/:shopId/quote-versions/:quoteVersionId/reopen`, then create the next quote version.
- Public approval responses are non-cacheable and rate-limited per approval link in the API. Apply an additional IP-based rate limit at the public Coolify proxy before exposing this route.
- All amounts are integer minor currency units. Operational status and payment status are separate state machines.
