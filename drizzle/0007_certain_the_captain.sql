ALTER TYPE "public"."financial_action_type" ADD VALUE IF NOT EXISTS 'PAYMENT_REVERSAL';--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "monthly_fee" numeric(12, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "plan_name" text DEFAULT 'ESTANDAR' NOT NULL;