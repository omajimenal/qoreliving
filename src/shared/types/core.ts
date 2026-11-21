import { z } from 'zod';

const uuid = z.string().uuid();
const isoDate = z.string().date();
const isoDateTime = z.string().datetime({ offset: true });
const money = z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, 'Must be a non-negative decimal amount');
const nonEmpty = z.string().trim().min(1);

export const featureFlagsSchema = z.object({
  has_amenities: z.boolean().default(true), amenities_booking_system: z.boolean().default(true), has_security_booth: z.boolean().default(true), has_parcel_management: z.boolean().default(true), has_developer_warranty: z.boolean().default(true), enforce_solvency_for_qr: z.boolean().default(true), enable_voting_module: z.boolean().default(false)
}).strict();
export type FeatureFlags = z.infer<typeof featureFlagsSchema>;
export const scheduleRulesSchema = z.object({ booking_mode: z.enum(['OPEN', 'APPROVAL_REQUIRED']), open_day_of_prior_month: z.number().int().min(1).max(31).optional(), weekdays: z.array(z.number().int().min(0).max(6)).optional(), open_time: z.string().regex(/^\d{2}:\d{2}$/).optional(), close_time: z.string().regex(/^\d{2}:\d{2}$/).optional(), max_duration_minutes: z.number().int().positive().optional(), max_advance_days: z.number().int().positive().optional() }).strict();
export const amenityRulesConfigSchema = z.object({ booking_mode: z.enum(['day', 'slot']).optional(), window_mode: z.enum(['OPEN_ALWAYS', 'SPECIFIC_DAY_PRIOR_MONTH', 'ROLLING_DAYS']), open_day_of_prior_month: z.number().int().min(1).max(31).optional(), rolling_days_advance: z.number().int().positive().optional(), available_days: z.array(z.number().int().min(1).max(7)).min(1), max_active_bookings: z.number().int().positive().default(1), is_full_day: z.boolean().default(false), open_time: z.string().regex(/^\d{2}:\d{2}$/).optional(), close_time: z.string().regex(/^\d{2}:\d{2}$/).optional(), description: z.string().trim().max(2000).optional() }).strict().superRefine((value, ctx) => { if (value.window_mode === 'SPECIFIC_DAY_PRIOR_MONTH' && value.open_day_of_prior_month === undefined) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['open_day_of_prior_month'], message: 'Required for SPECIFIC_DAY_PRIOR_MONTH' }); if (value.window_mode === 'ROLLING_DAYS' && value.rolling_days_advance === undefined) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['rolling_days_advance'], message: 'Required for ROLLING_DAYS' }); });
export type AmenityRulesConfig = z.infer<typeof amenityRulesConfigSchema>;

export const reservationModeSchema = z.enum([
  'ADMIN_ONLY',
  'WEIGHTED_LOTTERY',
  'INSTANT_FCFS',
]);
export type ReservationMode = z.infer<typeof reservationModeSchema>;

export const bookingPoliciesSchema = z.object({
  reservationMode: reservationModeSchema.default('INSTANT_FCFS'),
  bookingWindow: z.object({
    enabled: z.boolean().default(true),
    openDayOfMonth: z.number().int().min(1).max(31).default(20),
    openTime: z.string().regex(/^\d{2}:\d{2}$/).default('09:00'),
    targetMonth: z.enum(['NEXT_MONTH', 'CURRENT_MONTH']).default('NEXT_MONTH'),
  }),
  fairUsage: z.object({
    maxPerMonth: z.number().int().positive().nullable().default(1),
    maxPerYear: z.number().int().positive().nullable().default(3),
    cooldownMonths: z.number().int().nonnegative().nullable().default(3),
  }),
  requirements: z.object({
    requireSolvency: z.boolean().default(true),
    depositRequired: z.boolean().default(false),
    depositAmount: z.number().nonnegative().default(0),
    rentalFee: z.number().nonnegative().default(0),
  }),
  holdDurationMinutes: z.number().int().positive().default(5),
});
export type BookingPolicies = z.infer<typeof bookingPoliciesSchema>;

export const defaultBookingPolicies: BookingPolicies = {
  reservationMode: 'INSTANT_FCFS',
  bookingWindow: {
    enabled: true,
    openDayOfMonth: 20,
    openTime: '09:00',
    targetMonth: 'NEXT_MONTH',
  },
  fairUsage: {
    maxPerMonth: 1,
    maxPerYear: 3,
    cooldownMonths: 3,
  },
  requirements: {
    requireSolvency: true,
    depositRequired: false,
    depositAmount: 0,
    rentalFee: 0,
  },
  holdDurationMinutes: 5,
};

export const tenantSchema = z.object({ id: uuid, trade_name: nonEmpty, legal_name: nonEmpty, tax_id: z.string().trim().regex(/^[A-Z&Ñ]{3,4}\d{6}[A-Z0-9]{3}$/i), is_active: z.boolean(), created_at: isoDateTime }).strict();
export type Tenant = z.infer<typeof tenantSchema>;
export const developmentSchema = z.object({ id: uuid, tenant_id: uuid, name: nonEmpty, location_city: nonEmpty, location_state: nonEmpty }).strict();
export type Development = z.infer<typeof developmentSchema>;
export const clusterSchema = z.object({ id: uuid, development_id: uuid, name: nonEmpty, feature_flags: featureFlagsSchema, maintenance_fee: money, created_at: isoDateTime }).strict();
export type Cluster = z.infer<typeof clusterSchema>;
export const unitSchema = z.object({ id: uuid, cluster_id: uuid, unit_number: nonEmpty, solvency_status: z.enum(['SOLVENT', 'DELINQUENT']), current_balance: money, created_at: isoDateTime }).strict();
export type Unit = z.infer<typeof unitSchema>;
export const userSchema = z.object({ id: uuid, email: z.string().email(), password_hash: nonEmpty, first_name: nonEmpty, last_name: nonEmpty, phone: z.string().trim().min(7).max(30).nullable(), is_active: z.boolean() }).strict();
export type User = z.infer<typeof userSchema>;
export const userAssignmentSchema = z.object({ id: uuid, user_id: uuid, role: z.enum(['SUPERUSER', 'TENANT_ADMIN', 'LOCAL_ADMIN', 'RESIDENT_OWNER', 'RESIDENT_TENANT', 'CLUBHOUSE_STAFF', 'SECURITY_GUARD']), tenant_id: uuid.nullable(), cluster_id: uuid.nullable(), unit_id: uuid.nullable() }).strict();
export type UserAssignment = z.infer<typeof userAssignmentSchema>;
export const maintenanceInvoiceSchema = z.object({ id: uuid, unit_id: uuid, concept: nonEmpty, amount: money, due_date: isoDate, status: z.enum(['PENDING', 'PAID', 'OVERDUE', 'CANCELLED']) }).strict();
export type MaintenanceInvoice = z.infer<typeof maintenanceInvoiceSchema>;
export const paymentReceiptSchema = z.object({ id: uuid, invoice_id: uuid, issued_by_admin: uuid, receipt_folio: z.string().regex(/^REC-[A-Z0-9-]+-\d{4}-\d+$/), amount_paid: money, pdf_url: z.string().url().nullable(), verification_hash: nonEmpty }).strict();
export type PaymentReceipt = z.infer<typeof paymentReceiptSchema>;
export const amenitySchema = z.object({ id: uuid, cluster_id: uuid, name: nonEmpty, category: nonEmpty, description: z.string().nullable(), capacity: z.number().int().positive(), requires_approval: z.boolean(), is_active: z.boolean(), rules_config: amenityRulesConfigSchema, booking_policies: bookingPoliciesSchema.optional().nullable() }).strict();
export type Amenity = z.infer<typeof amenitySchema>;
export const amenityBookingSchema = z.object({ id: uuid, amenity_id: uuid, unit_id: uuid, reserved_by: uuid, booking_date: isoDate, start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/), end_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/), guests_count: z.number().int().nonnegative(), notes: z.string().nullable(), deposit_status: z.enum(['NOT_REQUIRED', 'PENDING', 'PAID', 'REFUNDED']), status: z.enum(['PENDING', 'PENDING_APPROVAL', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED']) }).strict();
export type AmenityBooking = z.infer<typeof amenityBookingSchema>;
export const parcelSchema = z.object({ id: uuid, unit_id: uuid, received_by_guard: uuid, courier_name: nonEmpty, tracking_code: z.string().trim().max(120).nullable(), photo_url: z.string().url().nullable(), pickup_pin: z.string().regex(/^\d{4,6}$/), status: z.enum(['IN_VAULT', 'DELIVERED']) }).strict();
export type Parcel = z.infer<typeof parcelSchema>;
export const supportTicketSchema = z.object({ id: uuid, unit_id: uuid, created_by: uuid, category: z.enum(['DEVELOPER_WARRANTY', 'COMMUNITY_MAINTENANCE']), official_warranty_folio: z.string().trim().max(120).nullable(), title: nonEmpty.max(200), description: nonEmpty.max(10000), photo_url: z.string().url().nullable(), priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']), status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']), assigned_to: uuid.nullable(), technician_notes: z.string().nullable(), resolution_confirmed_by: uuid.nullable(), resolution_rating: z.number().int().min(1).max(5).nullable(), resolution_feedback: z.string().nullable(), created_at: isoDateTime, updated_at: isoDateTime, resolved_at: isoDateTime.nullable() }).strict();
export type SupportTicket = z.infer<typeof supportTicketSchema>;
export const financialAuditLogSchema = z.object({ id: uuid, cluster_id: uuid, unit_id: uuid, invoice_id: uuid.nullable(), performed_by_admin_id: uuid, action_type: z.enum(['MANUAL_PAYMENT_OVERRIDE', 'BALANCE_ADJUSTMENT', 'CANCELLATION', 'PAYMENT_REVERSAL']), previous_status: z.enum(['PENDING', 'OVERDUE', 'PAID', 'CANCELLED']), new_status: z.enum(['PENDING', 'OVERDUE', 'PAID', 'CANCELLED']), amount: money, payment_method: z.enum(['TRANSFERENCIA', 'EFECTIVO', 'TARJETA', 'OTRO']), reference_folio: z.string().trim().max(100).nullable(), reason: nonEmpty.max(5000), receipt_folio: z.string().regex(/^REC-[A-Z0-9-]+-\d{4}-\d+(-REV)?$/), created_at: isoDateTime }).strict();
export type FinancialAuditLog = z.infer<typeof financialAuditLogSchema>;

export const coreSchemas = { tenantSchema, developmentSchema, clusterSchema, unitSchema, userSchema, userAssignmentSchema, maintenanceInvoiceSchema, paymentReceiptSchema, amenitySchema, amenityBookingSchema, parcelSchema, supportTicketSchema, financialAuditLogSchema } as const;
