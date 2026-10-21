ALTER TYPE parcel_status ADD VALUE IF NOT EXISTS 'IN_GUARD_BOOTH';
ALTER TABLE parcels ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;
ALTER TABLE parcels ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$ BEGIN
  CREATE TYPE visitor_access_type AS ENUM ('PEDESTRIAN', 'VEHICLE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE visitor_pass_status AS ENUM ('ACTIVE', 'REVOKED', 'EXPIRED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS visitor_passes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cluster_id UUID NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
  unit_id UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES users(id),
  visitor_name TEXT NOT NULL,
  vehicle_plates TEXT,
  access_type visitor_access_type NOT NULL,
  valid_from TIMESTAMPTZ NOT NULL,
  valid_until TIMESTAMPTZ NOT NULL,
  token_hash TEXT NOT NULL,
  status visitor_pass_status NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS visitor_passes_unit_idx ON visitor_passes(unit_id);
CREATE INDEX IF NOT EXISTS visitor_passes_cluster_validity_idx ON visitor_passes(cluster_id, valid_from, valid_until);
