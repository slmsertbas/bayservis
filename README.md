# BayServis

A SaaS platform for auto service shops (oto servis) to manage their entire workflow from one system: appointments, work orders, customer approvals, invoicing, and payments.

> Randevudan ödemeye, tüm işler tek yerde.
> ("From appointment to payment, everything in one place.")

## Status

The repository contains two independently deployable initial-release services:

- `./` - Next.js frontend with a same-origin API bridge, OIDC Authorization Code + PKCE login, and Turkish production UI.
- `backend/` - Fastify and PostgreSQL operational API with tenant scoping, OIDC-ready staff authorization, migrations, approvals, invoicing, and payments.

The operational app routes use the API bridge for live Dashboard, Takvim, İş Emirleri, Kontrol, Teklif, Müşteri Onayı, Fatura, Ödeme, Müşteri, and Ayarlar data. The bridge fails closed when the API origin, shop ID, or staff session is not configured; it does not expose database credentials or bypass authorization with client-side checks.

For a Coolify deployment, configure the root Dockerfile as the web service (port 3000) and `backend/Dockerfile` as the API service (port 3001). Set `BAYSERVIS_API_URL=https://<api-host>` and `BAYSERVIS_SHOP_ID=<uuid>` on the web service. Set the API's `APPROVAL_LINK_BASE_URL=https://<web-host>/approval`; the web service proxies both staff API calls and public approval actions same-origin, so `CORS_ORIGIN` is only needed if the API is also exposed to another browser client.

## Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Quality checks:

```bash
npm run lint
npm run build
```

For the API, see [backend/README.md](backend/README.md). Its checks are:

```bash
cd backend
npm run check
npm run build
npm test
```

## Implemented routes

- `/`, `/pricing`, `/onboarding`
- `/login`, `/dashboard`, `/calendar`, `/work-orders`, `/work-orders/<uuid>`
- `/customers`, `/customers/<uuid>`, `/invoices`, `/settings`
- `/technician/work-orders/<uuid>`, `/approval/<opaque-token>`

The old fixture components remain in the repository as archived interaction references for later cleanup; they are not used by the operational routes above.

## Product scope (from the design brief)

**Core promise:** one system to run a car service shop's day-to-day operations, replacing spreadsheets/paper work orders.

**Planned app sections:**
- Genel Bakış (Overview/Dashboard)
- Takvim (Calendar)
- İş Emirleri (Work Orders)
- Müşteriler (Customers)
- Faturalar (Invoices)
- Ayarlar (Settings)

**Key flows covered in the prototype:**
- Marketing site / landing page
- Pricing (single plan, everything included — no tiers)
- Onboarding: service info → basic financial settings → team → first work order
- Main app (technician-facing work order handling)
- Customer approval flow (customer approves work/pricing before it proceeds)

## Design brief

`design/BayServis.dc.html` is the current interactive HTML prototype covering the flows above (open it in a browser; it has a screen switcher in the top-right corner). `design/BayServis-v1.dc.html` is the previous iteration, kept for reference. `design/support.js` is a required runtime dependency for the prototype. `design/thumbnail.png` is a preview image.

Treat this as **visual and flow direction**, not application runtime. The implementation does not import or depend on `support.js`, and it does not include the prototype screen switcher.

## Tech stack

- Next.js 16 with the App Router
- TypeScript and React 19
- Tailwind CSS v4 for the base stylesheet pipeline, with focused product CSS
- `next/font` Inter typography and Lucide icons
- Server-side API bridge with HttpOnly OIDC session cookies and typed live API clients
- Fastify 5, PostgreSQL 16, and Zod for the deployable API
