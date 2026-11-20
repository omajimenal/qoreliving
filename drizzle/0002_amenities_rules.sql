ALTER TYPE booking_status ADD VALUE IF NOT EXISTS 'PENDING_APPROVAL';--> statement-breakpoint
ALTER TYPE booking_status ADD VALUE IF NOT EXISTS 'REJECTED';--> statement-breakpoint

DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'amenities' AND column_name = 'schedule_rules'
  ) THEN
    ALTER TABLE amenities RENAME COLUMN schedule_rules TO rules_config;
  END IF;
END $$;--> statement-breakpoint
ALTER TABLE amenities ADD COLUMN IF NOT EXISTS description text;--> statement-breakpoint
ALTER TABLE amenities ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;--> statement-breakpoint
ALTER TABLE amenity_bookings ADD COLUMN IF NOT EXISTS notes text;--> statement-breakpoint

UPDATE amenities
SET rules_config = jsonb_strip_nulls(jsonb_build_object(
  'window_mode', CASE
    WHEN rules_config ? 'open_day_of_prior_month' THEN 'SPECIFIC_DAY_PRIOR_MONTH'
    WHEN rules_config ? 'max_advance_days' THEN 'ROLLING_DAYS'
    ELSE 'OPEN_ALWAYS'
  END,
  'open_day_of_prior_month', rules_config->'open_day_of_prior_month',
  'rolling_days_advance', rules_config->'max_advance_days',
  'available_days', CASE WHEN rules_config ? 'weekdays' THEN (SELECT jsonb_agg(CASE WHEN (day_value)::int = 0 THEN 7 ELSE (day_value)::int END) FROM jsonb_array_elements_text(rules_config->'weekdays') AS day_value) ELSE '[1,2,3,4,5,6,7]'::jsonb END,
  'max_active_bookings', 1,
  'is_full_day', false,
  'open_time', rules_config->'open_time',
  'close_time', rules_config->'close_time',
  'description', NULL
))
WHERE rules_config ? 'booking_mode';--> statement-breakpoint

CREATE INDEX IF NOT EXISTS amenity_bookings_active_lookup_idx ON amenity_bookings (amenity_id, booking_date, status);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS amenities_active_idx ON amenities (cluster_id, is_active);
