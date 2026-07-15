# BayServis

A SaaS platform for auto service shops (oto servis) to manage their entire workflow from one system: appointments, work orders, customer approvals, invoicing, and payments.

> Randevudan ödemeye, tüm işler tek yerde.
> ("From appointment to payment, everything in one place.")

## Status

Pre-development. This repo currently contains the MVP design brief/prototype only — no application code yet.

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

Treat this as **visual and flow direction**, not a locked spec — improve weak spacing, contrast, mobile responsiveness, and UX gaps the same way you would for any real product build.

## Tech stack

Not yet decided. To be scaffolded when implementation starts.
