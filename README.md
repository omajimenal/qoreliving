# QoreLiving

SaaS B2B2C multi-tenant para operación residencial y comunitaria.

## Local setup

1. Copy `.env.example` to `.env.local` and set `DATABASE_URL` and `SESSION_SECRET`.
2. Install dependencies with `npm install`.
3. Generate/apply schema with `npm run db:generate` and `npm run db:migrate`.
4. Start with `npm run dev`.

The application transaction must set `app.tenant_id` and `app.cluster_id` after authenticating the session. The RLS migration intentionally denies rows when either context is absent.

Finance is manual and audit-first: `recordManualPayment` updates the invoice, receipt, unit balance, solvency and `financial_audit_logs` in one ACID transaction. Audit rows are append-only at the database level. Historical `payment_proofs` rows are retained for reference but no longer participate in the active flow.

Amenity routes:

- `/residente/amenidades` — explorer and resident reservations.
- `/residente/amenidades/[id]` — availability rules and booking request.
- `/admin/amenidades` — approval queue and per-amenity rule configuration.

Apply migrations with `npm run db:migrate` before using these routes.
