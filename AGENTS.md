# BayServis Agent Guide

## Product Source And Scope

- BayServis is a Turkish SaaS workflow product for auto service shops. Optimize for fast, accurate daily operations: appointments, work orders, customer approvals, invoices, and payments.
- Use established Turkish terms consistently: `İş Emri`, `Teklif`, `Müşteri Onayı`, `Fatura`, `Ödeme`, `Teknisyen`, `Müşteri`, `Araç`, `Plaka`, `KDV`, and `Teslime Hazır`. Use Turkish formatting for customer-facing money, dates, and numbers unless product settings explicitly override it.
- `design/BayServis.dc.html` is the active visual and flow reference. `design/BayServis-v1.dc.html` is archived reference material. Do not edit anything under `design/` unless the task explicitly requests a design-source change.
- Treat the prototype as direction, not a complete technical specification. Resolve unclear behavior from the product goal and surrounding flow; record material assumptions in the final response.
- Do not ship the prototype screen switcher as product UI.
- The frontend uses Next.js. The operational API lives in `backend/` and uses Fastify, PostgreSQL, Zod, and typed SQL. Do not introduce another backend framework, ORM, global client-state library, or API transport solely by preference.

## Product And Data Integrity

- Keep appointment, work order, quote, approval, invoice, and payment as distinct domain concepts. An `İş Emri` is the central operational record connecting the customer, vehicle, technician, work, approval, billing, and history.
- Model the workflow explicitly: appointment/vehicle intake -> inspection -> quote -> customer approval -> in progress or waiting for parts -> invoice/payment -> ready for delivery -> completed. Do not silently skip or invalidate required lifecycle gates.
- An approved price or scope must not change without an explicit change and re-approval flow.
- Represent money precisely with minor units or a decimal-safe type; never rely on binary floating-point arithmetic for totals, tax, discounts, or payments.
- Centralize locale, currency, and date/time handling. Do not scatter formatting rules or make undocumented timezone assumptions.
- Treat customer, vehicle, payment, and contact data as sensitive. Never log it unnecessarily, commit secrets, or expose it through client-only authorization checks.
- Store and aggregate money in integer minor units. Scope every data query and mutation to `shop_id`; composite foreign keys exist to prevent cross-tenant references, but are not a substitute for application authorization.
- Production API authentication is OIDC-only. Development headers are local tooling and must never be enabled in production.
- Database migrations are append-only, checksum-verified, and executed as a dedicated deployment step. Never change a migration that could already be applied; add a new migration instead.

## UI And Interaction Quality

- Preserve the product's Turkish terminology and operational language unless the task specifies another locale.
- Build usable flows, not static screens. Forms and actions need validation, pending, success, empty, and recoverable-error states where applicable.
- Customer approval must clearly show the vehicle, proposed items, labour, parts, KDV, total, item-level decisions where relevant, and a final confirmed state.
- Use semantic HTML, visible labels, keyboard-accessible controls, meaningful focus states, sufficient contrast, and responsive layouts. Test the design at narrow and wide viewports when UI tooling is available.
- Favor dense, scannable operational interfaces over marketing-style decoration in the authenticated product.

## Engineering Discipline

- Inspect local conventions before editing. Keep changes narrowly scoped and avoid unrelated refactors, dependency churn, generated-file edits, or duplicate abstractions.
- Prefer structured domain models and typed boundaries over stringly typed data and ad hoc parsing.
- Separate presentational UI from business rules where doing so makes behavior easier to test and reuse; do not create abstractions without a concrete need.
- Use stable loading, error, and empty states. Do not conceal failed network or persistence operations with optimistic-looking mock success.

## Verification And Handoff

- Run the narrowest relevant checks first, then the appropriate build, type, lint, and test commands once the project provides them.
- Add or update focused tests for business rules, state transitions, and regressions introduced by a change. State clearly when verification cannot run.
- Review the final diff for broken flows, data leaks, responsive overflow, accessibility regressions, and unintended changes to design reference files.
- For unclear regulated or irreversible behavior such as tax rules, invoices, partial payments, approval reversals, or roles, surface the question before encoding an assumption.

## Agent Collaboration

- Use `efficient-explorer` only for independent, read-only reconnaissance. Keep product decisions, edits, and verification in the primary agent.
- Give subagents bounded ownership and concise return requirements. Do not run overlapping write tasks against the same files.
