# BayServis

A SaaS platform for auto service shops (oto servis) to manage their entire workflow from one system: appointments, work orders, customer approvals, invoicing, and payments.

> Randevudan ödemeye, tüm işler tek yerde.
> ("From appointment to payment, everything in one place.")

## Status

The repository contains two independently deployable MVP services:

- `./` - Next.js frontend using typed in-memory demo data for the approved interaction design.
- `backend/` - Fastify and PostgreSQL operational API with tenant scoping, OIDC-ready staff authorization, migrations, approvals, invoicing, and payments.

The frontend is not yet connected to the production API because its OIDC provider and deployed API origin must be configured first. It does not expose database credentials or bypass authorization with client-side checks.

After the Coolify API receives a public HTTPS origin, set `BAYSERVIS_API_URL=https://<api-host>` in Vercel. This server-side frontend variable enables real opaque customer approval links at `/approval/<token>`; configure the API's `CORS_ORIGIN` to the frontend origin for the decision actions in that page.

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
- `/dashboard`, `/calendar`, `/work-orders`, `/work-orders/1048`
- `/customers`, `/customers/ahmet-demir`, `/invoices`, `/settings`
- `/technician/work-orders/1048`, `/approval/1048`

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
- Typed in-memory fixtures plus a small React context for cross-route demo state
- Fastify 5, PostgreSQL 16, and Zod for the deployable API
