# BayServis

A SaaS platform for auto service shops (oto servis) to manage their entire workflow from one system: appointments, work orders, customer approvals, invoicing, and payments.

> Randevudan ödemeye, tüm işler tek yerde.
> ("From appointment to payment, everything in one place.")

## Status

Frontend MVP implemented with Next.js, TypeScript, Tailwind CSS, and typed in-memory demo data. It intentionally has no backend, authentication, persistence, API routes, or external integrations.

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
