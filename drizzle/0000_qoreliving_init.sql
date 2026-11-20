DO $$ BEGIN
 CREATE TYPE "public"."assignment_role" AS ENUM('SUPERUSER', 'TENANT_ADMIN', 'LOCAL_ADMIN', 'RESIDENT_OWNER', 'RESIDENT_TENANT', 'CLUBHOUSE_STAFF', 'SECURITY_GUARD');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."booking_deposit_status" AS ENUM('NOT_REQUIRED', 'PENDING', 'PAID', 'REFUNDED');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."booking_status" AS ENUM('PENDING', 'PENDING_APPROVAL', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."financial_action_type" AS ENUM('MANUAL_PAYMENT_OVERRIDE', 'BALANCE_ADJUSTMENT', 'CANCELLATION');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."financial_payment_method" AS ENUM('TRANSFERENCIA', 'EFECTIVO', 'TARJETA', 'OTRO');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."invoice_status" AS ENUM('PENDING', 'PAID', 'OVERDUE', 'CANCELLED');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."parcel_status" AS ENUM('IN_GUARD_BOOTH', 'IN_VAULT', 'DELIVERED');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."proof_status" AS ENUM('PENDING_REVIEW', 'PRE_CONCILIATED', 'APPROVED', 'REJECTED');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."solvency_status" AS ENUM('SOLVENT', 'DELINQUENT');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."ticket_category" AS ENUM('DEVELOPER_WARRANTY', 'COMMUNITY_MAINTENANCE');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."ticket_priority" AS ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."ticket_status" AS ENUM('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."visitor_access_type" AS ENUM('PEDESTRIAN', 'VEHICLE');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."visitor_pass_status" AS ENUM('ACTIVE', 'REVOKED', 'EXPIRED');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "amenities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cluster_id" uuid NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"description" text,
	"capacity" numeric(8, 0) NOT NULL,
	"requires_approval" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"rules_config" jsonb NOT NULL,
	"booking_policies" jsonb
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "amenity_bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"amenity_id" uuid NOT NULL,
	"unit_id" uuid NOT NULL,
	"reserved_by" uuid NOT NULL,
	"booking_date" date NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"guests_count" numeric(8, 0) NOT NULL,
	"notes" text,
	"deposit_status" "booking_deposit_status" DEFAULT 'NOT_REQUIRED' NOT NULL,
	"status" "booking_status" DEFAULT 'PENDING' NOT NULL,
	"checked_in_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "amenity_check_ins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cluster_id" uuid NOT NULL,
	"unit_id" uuid NOT NULL,
	"booking_id" uuid,
	"amenity_id" uuid,
	"unit_number" text NOT NULL,
	"resident_name" text NOT NULL,
	"checked_in_by" uuid NOT NULL,
	"checked_in_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "announcements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sender_user_id" uuid,
	"scope_level" text NOT NULL,
	"target_tenant_id" uuid,
	"target_cluster_id" uuid,
	"target_unit_id" uuid,
	"target_user_id" uuid,
	"category" text NOT NULL,
	"priority" text DEFAULT 'NORMAL' NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"action_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "cluster_billing_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cluster_id" uuid NOT NULL,
	"issuer_name" text NOT NULL,
	"manager_name" text,
	"email" text,
	"phone" text,
	"address" text,
	"receipt_prefix" text DEFAULT 'REC-S18-' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "cluster_memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"cluster_id" uuid NOT NULL,
	"role" text DEFAULT 'LOCAL_ADMIN' NOT NULL,
	"committee_role" text DEFAULT 'NONE' NOT NULL,
	"can_host_community_events" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "clusters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"development_id" uuid NOT NULL,
	"name" text NOT NULL,
	"feature_flags" jsonb DEFAULT '{"has_amenities":true,"amenities_booking_system":true,"has_security_booth":true,"has_parcel_management":true,"has_developer_warranty":true,"enforce_solvency_for_qr":true,"enable_voting_module":false}'::jsonb NOT NULL,
	"maintenance_fee" numeric(12, 2) DEFAULT '0' NOT NULL,
	"due_day_of_month" integer DEFAULT 10 NOT NULL,
	"grace_days" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "developments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"location_city" text NOT NULL,
	"location_state" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "financial_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cluster_id" uuid NOT NULL,
	"unit_id" uuid NOT NULL,
	"invoice_id" uuid,
	"performed_by_admin_id" uuid NOT NULL,
	"action_type" "financial_action_type" NOT NULL,
	"previous_status" text NOT NULL,
	"new_status" text NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"payment_method" "financial_payment_method" NOT NULL,
	"reference_folio" text,
	"reason" text NOT NULL,
	"receipt_folio" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "maintenance_invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_id" uuid NOT NULL,
	"concept" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"due_date" date NOT NULL,
	"status" "invoice_status" DEFAULT 'PENDING' NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"announcement_id" uuid,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"category" text NOT NULL,
	"action_url" text,
	"is_read" boolean DEFAULT false NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "parcels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_id" uuid NOT NULL,
	"received_by_guard" uuid NOT NULL,
	"courier_name" text NOT NULL,
	"tracking_code" text,
	"photo_url" text,
	"pickup_pin" text NOT NULL,
	"status" "parcel_status" DEFAULT 'IN_GUARD_BOOTH' NOT NULL,
	"delivered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "payment_proofs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_id" uuid NOT NULL,
	"uploaded_by" uuid NOT NULL,
	"amount_reported" numeric(12, 2) NOT NULL,
	"reference_folio" text,
	"proof_file_url" text NOT NULL,
	"status" "proof_status" DEFAULT 'PENDING_REVIEW' NOT NULL,
	"admin_notes" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "payment_receipts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_id" uuid NOT NULL,
	"issued_by_admin" uuid NOT NULL,
	"receipt_folio" text NOT NULL,
	"amount_paid" numeric(12, 2) NOT NULL,
	"pdf_url" text,
	"verification_hash" text NOT NULL,
	"cluster_id" uuid,
	"unit_id" uuid,
	"user_id" uuid,
	"payment_method" text DEFAULT 'TRANSFERENCIA',
	"concept" text,
	"issuer_snapshot" jsonb,
	"payer_snapshot" jsonb,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "push_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "support_tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"category" "ticket_category" NOT NULL,
	"official_warranty_folio" text,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"photo_url" text,
	"priority" "ticket_priority" DEFAULT 'MEDIUM' NOT NULL,
	"status" "ticket_status" DEFAULT 'OPEN' NOT NULL,
	"assigned_to" uuid,
	"technician_notes" text,
	"resolution_confirmed_by" uuid,
	"resolution_rating" numeric(1, 0),
	"resolution_feedback" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tenants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trade_name" text NOT NULL,
	"legal_name" text NOT NULL,
	"tax_id" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cluster_id" uuid NOT NULL,
	"unit_number" text NOT NULL,
	"solvency_status" "solvency_status" DEFAULT 'SOLVENT' NOT NULL,
	"current_balance" numeric(12, 2) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "assignment_role" NOT NULL,
	"tenant_id" uuid,
	"cluster_id" uuid,
	"unit_id" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"phone" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"must_change_password" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "visitor_passes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cluster_id" uuid NOT NULL,
	"unit_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"visitor_name" text NOT NULL,
	"vehicle_plates" text,
	"access_type" "visitor_access_type" NOT NULL,
	"valid_from" timestamp with time zone NOT NULL,
	"valid_until" timestamp with time zone NOT NULL,
	"token_hash" text NOT NULL,
	"qr_token" text,
	"visitor_type" text DEFAULT 'VISITA_SOCIAL',
	"used_at" timestamp with time zone,
	"status" "visitor_pass_status" DEFAULT 'ACTIVE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "amenities" ADD CONSTRAINT "amenities_cluster_id_clusters_id_fk" FOREIGN KEY ("cluster_id") REFERENCES "public"."clusters"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "amenity_bookings" ADD CONSTRAINT "amenity_bookings_amenity_id_amenities_id_fk" FOREIGN KEY ("amenity_id") REFERENCES "public"."amenities"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "amenity_bookings" ADD CONSTRAINT "amenity_bookings_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "amenity_bookings" ADD CONSTRAINT "amenity_bookings_reserved_by_users_id_fk" FOREIGN KEY ("reserved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "amenity_check_ins" ADD CONSTRAINT "amenity_check_ins_cluster_id_clusters_id_fk" FOREIGN KEY ("cluster_id") REFERENCES "public"."clusters"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "amenity_check_ins" ADD CONSTRAINT "amenity_check_ins_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "amenity_check_ins" ADD CONSTRAINT "amenity_check_ins_booking_id_amenity_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."amenity_bookings"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "amenity_check_ins" ADD CONSTRAINT "amenity_check_ins_amenity_id_amenities_id_fk" FOREIGN KEY ("amenity_id") REFERENCES "public"."amenities"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "amenity_check_ins" ADD CONSTRAINT "amenity_check_ins_checked_in_by_users_id_fk" FOREIGN KEY ("checked_in_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "announcements" ADD CONSTRAINT "announcements_sender_user_id_users_id_fk" FOREIGN KEY ("sender_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "announcements" ADD CONSTRAINT "announcements_target_tenant_id_tenants_id_fk" FOREIGN KEY ("target_tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "announcements" ADD CONSTRAINT "announcements_target_cluster_id_clusters_id_fk" FOREIGN KEY ("target_cluster_id") REFERENCES "public"."clusters"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "announcements" ADD CONSTRAINT "announcements_target_unit_id_units_id_fk" FOREIGN KEY ("target_unit_id") REFERENCES "public"."units"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "announcements" ADD CONSTRAINT "announcements_target_user_id_users_id_fk" FOREIGN KEY ("target_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "cluster_billing_profiles" ADD CONSTRAINT "cluster_billing_profiles_cluster_id_clusters_id_fk" FOREIGN KEY ("cluster_id") REFERENCES "public"."clusters"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "cluster_memberships" ADD CONSTRAINT "cluster_memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "cluster_memberships" ADD CONSTRAINT "cluster_memberships_cluster_id_clusters_id_fk" FOREIGN KEY ("cluster_id") REFERENCES "public"."clusters"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "clusters" ADD CONSTRAINT "clusters_development_id_developments_id_fk" FOREIGN KEY ("development_id") REFERENCES "public"."developments"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "developments" ADD CONSTRAINT "developments_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "financial_audit_logs" ADD CONSTRAINT "financial_audit_logs_cluster_id_clusters_id_fk" FOREIGN KEY ("cluster_id") REFERENCES "public"."clusters"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "financial_audit_logs" ADD CONSTRAINT "financial_audit_logs_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "financial_audit_logs" ADD CONSTRAINT "financial_audit_logs_invoice_id_maintenance_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."maintenance_invoices"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "financial_audit_logs" ADD CONSTRAINT "financial_audit_logs_performed_by_admin_id_users_id_fk" FOREIGN KEY ("performed_by_admin_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "maintenance_invoices" ADD CONSTRAINT "maintenance_invoices_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "notifications" ADD CONSTRAINT "notifications_announcement_id_announcements_id_fk" FOREIGN KEY ("announcement_id") REFERENCES "public"."announcements"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "parcels" ADD CONSTRAINT "parcels_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "parcels" ADD CONSTRAINT "parcels_received_by_guard_users_id_fk" FOREIGN KEY ("received_by_guard") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "payment_proofs" ADD CONSTRAINT "payment_proofs_invoice_id_maintenance_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."maintenance_invoices"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "payment_proofs" ADD CONSTRAINT "payment_proofs_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "payment_receipts" ADD CONSTRAINT "payment_receipts_invoice_id_maintenance_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."maintenance_invoices"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "payment_receipts" ADD CONSTRAINT "payment_receipts_issued_by_admin_users_id_fk" FOREIGN KEY ("issued_by_admin") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "payment_receipts" ADD CONSTRAINT "payment_receipts_cluster_id_clusters_id_fk" FOREIGN KEY ("cluster_id") REFERENCES "public"."clusters"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "payment_receipts" ADD CONSTRAINT "payment_receipts_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "payment_receipts" ADD CONSTRAINT "payment_receipts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_assigned_to_users_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_resolution_confirmed_by_users_id_fk" FOREIGN KEY ("resolution_confirmed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "units" ADD CONSTRAINT "units_cluster_id_clusters_id_fk" FOREIGN KEY ("cluster_id") REFERENCES "public"."clusters"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_assignments" ADD CONSTRAINT "user_assignments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_assignments" ADD CONSTRAINT "user_assignments_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_assignments" ADD CONSTRAINT "user_assignments_cluster_id_clusters_id_fk" FOREIGN KEY ("cluster_id") REFERENCES "public"."clusters"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_assignments" ADD CONSTRAINT "user_assignments_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "visitor_passes" ADD CONSTRAINT "visitor_passes_cluster_id_clusters_id_fk" FOREIGN KEY ("cluster_id") REFERENCES "public"."clusters"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "visitor_passes" ADD CONSTRAINT "visitor_passes_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "visitor_passes" ADD CONSTRAINT "visitor_passes_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "amenities_cluster_idx" ON "amenities" USING btree ("cluster_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "amenities_active_idx" ON "amenities" USING btree ("cluster_id","is_active");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "bookings_amenity_date_idx" ON "amenity_bookings" USING btree ("amenity_id","booking_date");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "bookings_unit_idx" ON "amenity_bookings" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "amenity_check_ins_cluster_date_idx" ON "amenity_check_ins" USING btree ("cluster_id","checked_in_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "amenity_check_ins_unit_idx" ON "amenity_check_ins" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "announcements_cluster_idx" ON "announcements" USING btree ("target_cluster_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "announcements_unit_idx" ON "announcements" USING btree ("target_unit_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "announcements_user_idx" ON "announcements" USING btree ("target_user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "announcements_created_idx" ON "announcements" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cluster_billing_cluster_idx" ON "cluster_billing_profiles" USING btree ("cluster_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cluster_memberships_user_cluster_idx" ON "cluster_memberships" USING btree ("user_id","cluster_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cluster_memberships_user_idx" ON "cluster_memberships" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cluster_memberships_cluster_idx" ON "cluster_memberships" USING btree ("cluster_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clusters_development_idx" ON "clusters" USING btree ("development_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "developments_tenant_idx" ON "developments" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "financial_audit_cluster_created_idx" ON "financial_audit_logs" USING btree ("cluster_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "financial_audit_unit_created_idx" ON "financial_audit_logs" USING btree ("unit_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "financial_audit_receipt_folio_idx" ON "financial_audit_logs" USING btree ("receipt_folio");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "invoices_unit_concept_idx" ON "maintenance_invoices" USING btree ("unit_id","concept");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "invoices_unit_idx" ON "maintenance_invoices" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "invoices_status_due_idx" ON "maintenance_invoices" USING btree ("status","due_date");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notifications_user_idx" ON "notifications" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notifications_user_read_idx" ON "notifications" USING btree ("user_id","is_read");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notifications_created_idx" ON "notifications" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parcels_unit_idx" ON "parcels" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parcels_status_idx" ON "parcels" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "proofs_invoice_idx" ON "payment_proofs" USING btree ("invoice_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "receipts_folio_idx" ON "payment_receipts" USING btree ("receipt_folio");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "receipts_invoice_idx" ON "payment_receipts" USING btree ("invoice_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "receipts_unit_idx" ON "payment_receipts" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "receipts_cluster_idx" ON "payment_receipts" USING btree ("cluster_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "push_subscriptions_endpoint_idx" ON "push_subscriptions" USING btree ("endpoint");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "push_subscriptions_user_idx" ON "push_subscriptions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tickets_unit_idx" ON "support_tickets" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tickets_status_idx" ON "support_tickets" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tickets_category_status_idx" ON "support_tickets" USING btree ("category","status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tickets_updated_idx" ON "support_tickets" USING btree ("updated_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tenants_tax_id_idx" ON "tenants" USING btree ("tax_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "units_cluster_number_idx" ON "units" USING btree ("cluster_id","unit_number");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "units_cluster_idx" ON "units" USING btree ("cluster_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assignments_user_idx" ON "user_assignments" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assignments_cluster_idx" ON "user_assignments" USING btree ("cluster_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "assignments_tenant_idx" ON "user_assignments" USING btree ("tenant_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_idx" ON "users" USING btree ("email");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "visitor_passes_unit_idx" ON "visitor_passes" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "visitor_passes_cluster_validity_idx" ON "visitor_passes" USING btree ("cluster_id","valid_from","valid_until");
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pgcrypto;--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_current_tenant_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.tenant_id', true), '')::uuid $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_current_cluster_id() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.cluster_id', true), '')::uuid $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS developments_tenant_id_idx ON developments (tenant_id);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS clusters_development_id_idx ON clusters (development_id);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS units_cluster_id_idx ON units (cluster_id);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS user_assignments_tenant_cluster_unit_idx ON user_assignments (tenant_id, cluster_id, unit_id);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS maintenance_invoices_unit_status_idx ON maintenance_invoices (unit_id, status);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS maintenance_invoices_unit_concept_uidx ON maintenance_invoices (unit_id, concept);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS payment_proofs_invoice_status_idx ON payment_proofs (invoice_id, status);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS payment_receipts_invoice_id_idx ON payment_receipts (invoice_id);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS amenities_cluster_id_idx ON amenities (cluster_id);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS amenity_bookings_amenity_date_idx ON amenity_bookings (amenity_id, booking_date);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS parcels_unit_status_idx ON parcels (unit_id, status);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS support_tickets_unit_status_idx ON support_tickets (unit_id, status);--> statement-breakpoint
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE developments ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE clusters ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE units ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE users ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE user_assignments ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE maintenance_invoices ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE payment_proofs ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE payment_receipts ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE amenities ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE amenity_bookings ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE parcels ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DO $$ BEGIN CREATE POLICY tenants_isolated ON tenants USING (id = app_current_tenant_id()) WITH CHECK (id = app_current_tenant_id()); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN CREATE POLICY developments_isolated ON developments USING (tenant_id = app_current_tenant_id()) WITH CHECK (tenant_id = app_current_tenant_id()); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN CREATE POLICY clusters_isolated ON clusters USING (id = app_current_cluster_id() AND development_id IN (SELECT id FROM developments WHERE tenant_id = app_current_tenant_id())) WITH CHECK (id = app_current_cluster_id() AND development_id IN (SELECT id FROM developments WHERE tenant_id = app_current_tenant_id())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN CREATE POLICY units_isolated ON units USING (cluster_id = app_current_cluster_id()) WITH CHECK (cluster_id = app_current_cluster_id()); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN CREATE POLICY users_isolated ON users USING (id IN (SELECT user_id FROM user_assignments WHERE tenant_id = app_current_tenant_id() AND (cluster_id = app_current_cluster_id() OR cluster_id IS NULL))) WITH CHECK (id IN (SELECT user_id FROM user_assignments WHERE tenant_id = app_current_tenant_id() AND (cluster_id = app_current_cluster_id() OR cluster_id IS NULL))); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN CREATE POLICY assignments_isolated ON user_assignments USING (tenant_id = app_current_tenant_id() AND (cluster_id = app_current_cluster_id() OR cluster_id IS NULL)) WITH CHECK (tenant_id = app_current_tenant_id() AND (cluster_id = app_current_cluster_id() OR cluster_id IS NULL)); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN CREATE POLICY invoices_isolated ON maintenance_invoices USING (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id())) WITH CHECK (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN CREATE POLICY proofs_isolated ON payment_proofs USING (invoice_id IN (SELECT i.id FROM maintenance_invoices i JOIN units u ON u.id = i.unit_id WHERE u.cluster_id = app_current_cluster_id())) WITH CHECK (invoice_id IN (SELECT i.id FROM maintenance_invoices i JOIN units u ON u.id = i.unit_id WHERE u.cluster_id = app_current_cluster_id())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN CREATE POLICY receipts_isolated ON payment_receipts USING (invoice_id IN (SELECT i.id FROM maintenance_invoices i JOIN units u ON u.id = i.unit_id WHERE u.cluster_id = app_current_cluster_id())) WITH CHECK (invoice_id IN (SELECT i.id FROM maintenance_invoices i JOIN units u ON u.id = i.unit_id WHERE u.cluster_id = app_current_cluster_id())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN CREATE POLICY amenities_isolated ON amenities USING (cluster_id = app_current_cluster_id()) WITH CHECK (cluster_id = app_current_cluster_id()); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN CREATE POLICY bookings_isolated ON amenity_bookings USING (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id())) WITH CHECK (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN CREATE POLICY parcels_isolated ON parcels USING (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id())) WITH CHECK (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN CREATE POLICY tickets_isolated ON support_tickets USING (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id())) WITH CHECK (unit_id IN (SELECT id FROM units WHERE cluster_id = app_current_cluster_id())); EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_assignment_cluster() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.unit_id IS NOT NULL AND NEW.cluster_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM units WHERE id = NEW.unit_id AND cluster_id = NEW.cluster_id) THEN
    RAISE EXCEPTION 'unit_id must belong to cluster_id';
  END IF;
  RETURN NEW;
END; $$;--> statement-breakpoint
DROP TRIGGER IF EXISTS user_assignments_cluster_guard ON user_assignments;--> statement-breakpoint
CREATE TRIGGER user_assignments_cluster_guard BEFORE INSERT OR UPDATE ON user_assignments FOR EACH ROW EXECUTE FUNCTION enforce_assignment_cluster();
