-- Legacy payment_proofs data is intentionally retained. New finance flows are manual and do not write to it.
CREATE TYPE financial_action_type AS ENUM ('MANUAL_PAYMENT_OVERRIDE', 'BALANCE_ADJUSTMENT', 'CANCELLATION');
CREATE TYPE financial_payment_method AS ENUM ('TRANSFERENCIA', 'EFECTIVO', 'TARJETA', 'OTRO');

CREATE TABLE financial_audit_logs (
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
);

CREATE INDEX financial_audit_cluster_created_idx ON financial_audit_logs (cluster_id, created_at DESC);
CREATE INDEX financial_audit_unit_created_idx ON financial_audit_logs (unit_id, created_at DESC);

ALTER TABLE financial_audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY financial_audit_logs_isolated ON financial_audit_logs
  USING (cluster_id = app_current_cluster_id())
  WITH CHECK (cluster_id = app_current_cluster_id());

CREATE OR REPLACE FUNCTION prevent_financial_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'financial_audit_logs is append-only and immutable';
END; $$;
CREATE TRIGGER financial_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON financial_audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_financial_audit_mutation();
