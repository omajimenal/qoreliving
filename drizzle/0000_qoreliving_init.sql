CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- The application transaction must set these values after validating the session:
-- SELECT set_config('app.tenant_id', '<tenant uuid>', true);
-- SELECT set_config('app.cluster_id', '<cluster uuid>', true);
-- The migrations/owner role must retain BYPASSRLS; application roles must not.
CREATE OR REPLACE FUNCTION app_current_tenant_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.tenant_id', true), '')::uuid $$;
CREATE OR REPLACE FUNCTION app_current_cluster_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.cluster_id', true), '')::uuid $$;

CREATE INDEX IF NOT EXISTS developments_tenant_id_idx ON developments (tenant_id);
CREATE INDEX IF NOT EXISTS clusters_development_id_idx ON clusters (development_id);
CREATE INDEX IF NOT EXISTS units_cluster_id_idx ON units (cluster_id);
CREATE INDEX IF NOT EXISTS user_assignments_tenant_cluster_unit_idx ON user_assignments (tenant_id, cluster_id, unit_id);
CREATE INDEX IF NOT EXISTS maintenance_invoices_unit_status_idx ON maintenance_invoices (unit_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS maintenance_invoices_unit_concept_uidx ON maintenance_invoices (unit_id, concept);
CREATE INDEX IF NOT EXISTS payment_proofs_invoice_status_idx ON payment_proofs (invoice_id, status);
CREATE INDEX IF NOT EXISTS payment_receipts_invoice_id_idx ON payment_receipts (invoice_id);
CREATE INDEX IF NOT EXISTS amenities_cluster_id_idx ON amenities (cluster_id);
CREATE INDEX IF NOT EXISTS amenity_bookings_amenity_date_idx ON amenity_bookings (amenity_id, booking_date);
CREATE INDEX IF NOT EXISTS parcels_unit_status_idx ON parcels (unit_id, status);
CREATE INDEX IF NOT EXISTS support_tickets_unit_status_idx ON support_tickets (unit_id, status);

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE developments ENABLE ROW LEVEL SECURITY;
ALTER TABLE clusters ENABLE ROW LEVEL SECURITY;
ALTER TABLE units ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE amenities ENABLE ROW LEVEL SECURITY;
ALTER TABLE amenity_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE parcels ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenants_isolated ON tenants USING (id = app_current_tenant_id()) WITH CHECK (id = app_current_tenant_id());
CREATE POLICY developments_isolated ON developments USING (tenant_id = app_current_tenant_id()) WITH CHECK (tenant_id = app_current_tenant_id());
CREATE POLICY clusters_isolated ON clusters USING (id = app_current_cluster_id() AND development_id IN (SELECT id FROM developments WHERE tenant_id = app_current_tenant_id())) WITH CHECK (id = app_current_cluster_id() AND development_id IN (SELECT id FROM developments WHERE tenant_id = app_current_tenant_id()));
CREATE POLICY units_isolated ON units USING (cluster_id = app_current_cluster_id()) WITH CHECK (cluster_id = app_current_cluster_id());
CREATE POLICY users_isolated ON users USING (id IN (SELECT user_id FROM user_assignments WHERE tenant_id = app_current_tenant_id() AND (cluster_id = app_current_cluster_id() OR cluster_id IS NULL))) WITH CHECK (id IN (SELECT user_id FROM user_assignments WHERE tenant_id = app_current_tenant_id() AND (cluster_id = app_current_cluster_id() OR cluster_id IS NULL)));
CREATE POLICY assignments_isolated ON user_assignments USING (tenant_id = app_current_tenant_id() AND (cluster_id = app_current_cluster_id() OR cluster_id IS NULL)) WITH CHECK (tenant_id = app_current_tenant_id() AND (cluster_id = app_current_cluster_id() OR cluster_id IS NULL));
CREATE POLICY invoices_isolated ON maintenance_invoices USING (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id())) WITH CHECK (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id()));
CREATE POLICY proofs_isolated ON payment_proofs USING (invoice_id IN (SELECT i.id FROM maintenance_invoices i JOIN units u ON u.id = i.unit_id WHERE u.cluster_id = app_current_cluster_id())) WITH CHECK (invoice_id IN (SELECT i.id FROM maintenance_invoices i JOIN units u ON u.id = i.unit_id WHERE u.cluster_id = app_current_cluster_id()));
CREATE POLICY receipts_isolated ON payment_receipts USING (invoice_id IN (SELECT i.id FROM maintenance_invoices i JOIN units u ON u.id = i.unit_id WHERE u.cluster_id = app_current_cluster_id())) WITH CHECK (invoice_id IN (SELECT i.id FROM maintenance_invoices i JOIN units u ON u.id = i.unit_id WHERE u.cluster_id = app_current_cluster_id()));
CREATE POLICY amenities_isolated ON amenities USING (cluster_id = app_current_cluster_id()) WITH CHECK (cluster_id = app_current_cluster_id());
CREATE POLICY bookings_isolated ON amenity_bookings USING (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id())) WITH CHECK (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id()));
CREATE POLICY parcels_isolated ON parcels USING (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id())) WITH CHECK (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id()));
CREATE POLICY tickets_isolated ON support_tickets USING (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id())) WITH CHECK (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id()));

-- Prevent a unit from being assigned to another cluster through a stale foreign key.
CREATE OR REPLACE FUNCTION enforce_assignment_cluster() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.unit_id IS NOT NULL AND NEW.cluster_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM units WHERE id = NEW.unit_id AND cluster_id = NEW.cluster_id) THEN
    RAISE EXCEPTION 'unit_id must belong to cluster_id';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER user_assignments_cluster_guard BEFORE INSERT OR UPDATE ON user_assignments FOR EACH ROW EXECUTE FUNCTION enforce_assignment_cluster();
