-- Legacy payment_proofs data is intentionally retained. New finance flows are manual and do not write to it.
DO $$ BEGIN
  CREATE TYPE financial_action_type AS ENUM ('MANUAL_PAYMENT_OVERRIDE', 'BALANCE_ADJUSTMENT', 'CANCELLATION');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
  CREATE TYPE financial_payment_method AS ENUM ('TRANSFERENCIA', 'EFECTIVO', 'TARJETA', 'OTRO');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint

CREATE TABLE IF NOT EXISTS financial_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cluster_id uuid NOT NULL REFERENCES clusters(id) ON DELETE RESTRICT,
  unit_id uuid NOT NULL REFERENCES units(id) ON DELETE RESTRICT,
  invoice_id uuid REFERENCES maintenance_invoices(id) ON DELETE RESTRICT,
  performed_by_admin_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  action_type financial_action_type NOT NULL,
  previous_status varchar(30) NOT NULL,
  new_status varchar(30) NOT NULL,
  amount numeric(10, 2) NOT NULL CHECK (amount > 0),
  payment_method financial_payment_method NOT NULL,
  reference_folio varchar(100),
  reason text NOT NULL CHECK (length(btrim(reason)) >= 5),
  receipt_folio varchar(100) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);--> statement-breakpoint

CREATE INDEX IF NOT EXISTS financial_audit_cluster_created_idx ON financial_audit_logs (cluster_id, created_at DESC);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS financial_audit_unit_created_idx ON financial_audit_logs (unit_id, created_at DESC);--> statement-breakpoint

ALTER TABLE financial_audit_logs ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY financial_audit_logs_isolated ON financial_audit_logs
    USING (cluster_id = app_current_cluster_id())
    WITH CHECK (cluster_id = app_current_cluster_id());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION prevent_financial_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'financial_audit_logs is append-only and immutable';
END; $$;--> statement-breakpoint
DROP TRIGGER IF EXISTS financial_audit_logs_immutable ON financial_audit_logs;--> statement-breakpoint
CREATE TRIGGER financial_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON financial_audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_financial_audit_mutation();
