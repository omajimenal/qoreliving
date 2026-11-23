import { relations, sql } from 'drizzle-orm';
import { boolean, date, index, integer, jsonb, numeric, pgEnum, pgTable, text, time, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import type { BookingPolicies } from '@/shared/types/core';

export const solvencyStatus = pgEnum('solvency_status', ['SOLVENT', 'DELINQUENT']);
export const assignmentRole = pgEnum('assignment_role', ['SUPERUSER', 'TENANT_ADMIN', 'LOCAL_ADMIN', 'RESIDENT_OWNER', 'RESIDENT_TENANT', 'CLUBHOUSE_STAFF', 'SECURITY_GUARD']);
export const invoiceStatus = pgEnum('invoice_status', ['PENDING', 'PAID', 'OVERDUE', 'CANCELLED']);
export const proofStatus = pgEnum('proof_status', ['PENDING_REVIEW', 'PRE_CONCILIATED', 'APPROVED', 'REJECTED']);
export const parcelStatus = pgEnum('parcel_status', ['IN_GUARD_BOOTH', 'IN_VAULT', 'DELIVERED']);
export const visitorAccessType = pgEnum('visitor_access_type', ['PEDESTRIAN', 'VEHICLE']);
export const visitorPassStatus = pgEnum('visitor_pass_status', ['ACTIVE', 'REVOKED', 'EXPIRED']);
export const ticketCategory = pgEnum('ticket_category', ['DEVELOPER_WARRANTY', 'COMMUNITY_MAINTENANCE']);
export const ticketPriority = pgEnum('ticket_priority', ['LOW', 'MEDIUM', 'HIGH', 'URGENT']);
export const ticketStatus = pgEnum('ticket_status', ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']);
export const bookingDepositStatus = pgEnum('booking_deposit_status', ['NOT_REQUIRED', 'PENDING', 'PAID', 'REFUNDED']);
export const bookingStatus = pgEnum('booking_status', ['PENDING', 'PENDING_APPROVAL', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED']);
export const financialActionType = pgEnum('financial_action_type', ['MANUAL_PAYMENT_OVERRIDE', 'BALANCE_ADJUSTMENT', 'CANCELLATION', 'PAYMENT_REVERSAL']);
export const financialPaymentMethod = pgEnum('financial_payment_method', ['TRANSFERENCIA', 'EFECTIVO', 'TARJETA', 'OTRO']);

export type FeatureFlags = { has_amenities: boolean; amenities_booking_system: boolean; has_security_booth: boolean; has_parcel_management: boolean; has_developer_warranty: boolean; enforce_solvency_for_qr: boolean; enable_voting_module: boolean };
export type ScheduleRules = { booking_mode: 'OPEN' | 'APPROVAL_REQUIRED'; open_day_of_prior_month?: number; weekdays?: number[]; open_time?: string; close_time?: string; max_duration_minutes?: number; max_advance_days?: number };
export type AmenityRulesConfig = { booking_mode?: 'day' | 'slot'; window_mode: 'OPEN_ALWAYS' | 'SPECIFIC_DAY_PRIOR_MONTH' | 'ROLLING_DAYS'; open_day_of_prior_month?: number; rolling_days_advance?: number; available_days: number[]; max_active_bookings: number; is_full_day: boolean; open_time?: string; close_time?: string; description?: string };

export const tenants = pgTable('tenants', {
  id: uuid('id').defaultRandom().primaryKey(),
  tradeName: text('trade_name').notNull(),
  legalName: text('legal_name').notNull(),
  taxId: text('tax_id').notNull(),
  monthlyFee: numeric('monthly_fee', { precision: 12, scale: 2 }).notNull().default('0'),
  planName: text('plan_name').notNull().default('ESTANDAR'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex('tenants_tax_id_idx').on(t.taxId)]);
export const developments = pgTable('developments', { id: uuid('id').defaultRandom().primaryKey(), tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }), name: text('name').notNull(), locationCity: text('location_city').notNull(), locationState: text('location_state').notNull() }, (t) => [index('developments_tenant_idx').on(t.tenantId)]);
export const clusters = pgTable('clusters', { id: uuid('id').defaultRandom().primaryKey(), developmentId: uuid('development_id').notNull().references(() => developments.id, { onDelete: 'cascade' }), name: text('name').notNull(), featureFlags: jsonb('feature_flags').$type<FeatureFlags>().notNull().default(sql`'{"has_amenities":true,"amenities_booking_system":true,"has_security_booth":true,"has_parcel_management":true,"has_developer_warranty":true,"enforce_solvency_for_qr":true,"enable_voting_module":false}'::jsonb`), maintenanceFee: numeric('maintenance_fee', { precision: 12, scale: 2 }).notNull().default('0'), dueDayOfMonth: integer('due_day_of_month').notNull().default(10), graceDays: integer('grace_days').notNull().default(0), createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow() }, (t) => [index('clusters_development_idx').on(t.developmentId)]);
export const units = pgTable('units', { id: uuid('id').defaultRandom().primaryKey(), clusterId: uuid('cluster_id').notNull().references(() => clusters.id, { onDelete: 'cascade' }), unitNumber: text('unit_number').notNull(), solvencyStatus: solvencyStatus('solvency_status').notNull().default('SOLVENT'), currentBalance: numeric('current_balance', { precision: 12, scale: 2 }).notNull().default('0'), createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow() }, (t) => [uniqueIndex('units_cluster_number_idx').on(t.clusterId, t.unitNumber), index('units_cluster_idx').on(t.clusterId)]);
export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    phone: text('phone'),
    isActive: boolean('is_active').notNull().default(true),
    mustChangePassword: boolean('must_change_password').notNull().default(false),
  },
  (t) => [uniqueIndex('users_email_idx').on(t.email)]
);
export const userAssignments = pgTable('user_assignments', { id: uuid('id').defaultRandom().primaryKey(), userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }), role: assignmentRole('role').notNull(), tenantId: uuid('tenant_id').references(() => tenants.id, { onDelete: 'cascade' }), clusterId: uuid('cluster_id').references(() => clusters.id, { onDelete: 'cascade' }), unitId: uuid('unit_id').references(() => units.id, { onDelete: 'cascade' }) }, (t) => [index('assignments_user_idx').on(t.userId), index('assignments_cluster_idx').on(t.clusterId), index('assignments_tenant_idx').on(t.tenantId)]);
export type CommitteeRole = 'PRESIDENTE' | 'SECRETARIO' | 'TESORERO' | 'VOCAL' | 'NONE';

export const clusterMemberships = pgTable(
  'cluster_memberships',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    clusterId: uuid('cluster_id')
      .notNull()
      .references(() => clusters.id, { onDelete: 'cascade' }),
    role: text('role').notNull().default('LOCAL_ADMIN'),
    committeeRole: text('committee_role').$type<CommitteeRole>().notNull().default('NONE'),
    canHostCommunityEvents: boolean('can_host_community_events').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('cluster_memberships_user_cluster_idx').on(t.userId, t.clusterId),
    index('cluster_memberships_user_idx').on(t.userId),
    index('cluster_memberships_cluster_idx').on(t.clusterId),
  ]
);
export const maintenanceInvoices = pgTable('maintenance_invoices', { id: uuid('id').defaultRandom().primaryKey(), unitId: uuid('unit_id').notNull().references(() => units.id, { onDelete: 'cascade' }), concept: text('concept').notNull(), amount: numeric('amount', { precision: 12, scale: 2 }).notNull(), dueDate: date('due_date').notNull(), status: invoiceStatus('status').notNull().default('PENDING') }, (t) => [uniqueIndex('invoices_unit_concept_idx').on(t.unitId, t.concept), index('invoices_unit_idx').on(t.unitId), index('invoices_status_due_idx').on(t.status, t.dueDate)]);
/** Legacy records retained for historical reference; new finance flows do not write to this table. */
export const paymentProofs = pgTable('payment_proofs', { id: uuid('id').defaultRandom().primaryKey(), invoiceId: uuid('invoice_id').notNull().references(() => maintenanceInvoices.id, { onDelete: 'cascade' }), uploadedBy: uuid('uploaded_by').notNull().references(() => users.id), amountReported: numeric('amount_reported', { precision: 12, scale: 2 }).notNull(), referenceFolio: text('reference_folio'), proofFileUrl: text('proof_file_url').notNull(), status: proofStatus('status').notNull().default('PENDING_REVIEW'), adminNotes: text('admin_notes') }, (t) => [index('proofs_invoice_idx').on(t.invoiceId)]);
export type IssuerSnapshot = {
  issuerName: string;
  businessName?: string;
  managerName?: string;
  email?: string;
  phone?: string;
  address?: string;
  rfc?: string;
  receiptPrefix?: string;
};

export type PayerSnapshot = {
  fullName: string;
  unitNumber: string;
  unitId?: string;
  userId?: string;
  email?: string;
  phone?: string;
};

export const clusterBillingProfiles = pgTable(
  'cluster_billing_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clusterId: uuid('cluster_id')
      .notNull()
      .references(() => clusters.id, { onDelete: 'cascade' }),
    issuerName: text('issuer_name').notNull(),
    managerName: text('manager_name'),
    email: text('email'),
    phone: text('phone'),
    address: text('address'),
    receiptPrefix: text('receipt_prefix').notNull().default('REC-S18-'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('cluster_billing_cluster_idx').on(t.clusterId)]
);

export const paymentReceipts = pgTable(
  'payment_receipts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    invoiceId: uuid('invoice_id').notNull().references(() => maintenanceInvoices.id),
    issuedByAdmin: uuid('issued_by_admin').notNull().references(() => users.id),
    receiptFolio: text('receipt_folio').notNull(),
    amountPaid: numeric('amount_paid', { precision: 12, scale: 2 }).notNull(),
    pdfUrl: text('pdf_url'),
    verificationHash: text('verification_hash').notNull(),
    clusterId: uuid('cluster_id').references(() => clusters.id, { onDelete: 'cascade' }),
    unitId: uuid('unit_id').references(() => units.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id),
    paymentMethod: text('payment_method').default('TRANSFERENCIA'),
    concept: text('concept'),
    issuerSnapshot: jsonb('issuer_snapshot').$type<IssuerSnapshot>(),
    payerSnapshot: jsonb('payer_snapshot').$type<PayerSnapshot>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex('receipts_folio_idx').on(t.receiptFolio),
    uniqueIndex('receipts_invoice_idx').on(t.invoiceId),
    index('receipts_unit_idx').on(t.unitId),
    index('receipts_cluster_idx').on(t.clusterId),
  ]
);
export const financialAuditLogs = pgTable('financial_audit_logs', { id: uuid('id').defaultRandom().primaryKey(), clusterId: uuid('cluster_id').notNull().references(() => clusters.id, { onDelete: 'restrict' }), unitId: uuid('unit_id').notNull().references(() => units.id, { onDelete: 'restrict' }), invoiceId: uuid('invoice_id').references(() => maintenanceInvoices.id, { onDelete: 'restrict' }), performedByAdminId: uuid('performed_by_admin_id').notNull().references(() => users.id, { onDelete: 'restrict' }), actionType: financialActionType('action_type').notNull(), previousStatus: text('previous_status').notNull(), newStatus: text('new_status').notNull(), amount: numeric('amount', { precision: 10, scale: 2 }).notNull(), paymentMethod: financialPaymentMethod('payment_method').notNull(), referenceFolio: text('reference_folio'), reason: text('reason').notNull(), receiptFolio: text('receipt_folio').notNull(), createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow() }, (t) => [index('financial_audit_cluster_created_idx').on(t.clusterId, t.createdAt), index('financial_audit_unit_created_idx').on(t.unitId, t.createdAt), uniqueIndex('financial_audit_receipt_folio_idx').on(t.receiptFolio)]);
export const amenities = pgTable('amenities', { id: uuid('id').defaultRandom().primaryKey(), clusterId: uuid('cluster_id').notNull().references(() => clusters.id, { onDelete: 'cascade' }), name: text('name').notNull(), category: text('category').notNull(), description: text('description'), capacity: numeric('capacity', { precision: 8, scale: 0 }).notNull(), requiresApproval: boolean('requires_approval').notNull().default(false), isActive: boolean('is_active').notNull().default(true), rulesConfig: jsonb('rules_config').$type<AmenityRulesConfig>().notNull(), bookingPolicies: jsonb('booking_policies').$type<BookingPolicies>() }, (t) => [index('amenities_cluster_idx').on(t.clusterId), index('amenities_active_idx').on(t.clusterId, t.isActive)]);
export const amenityBookings = pgTable(
  'amenity_bookings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    amenityId: uuid('amenity_id').notNull().references(() => amenities.id, { onDelete: 'cascade' }),
    unitId: uuid('unit_id').notNull().references(() => units.id),
    reservedBy: uuid('reserved_by').notNull().references(() => users.id),
    bookingDate: date('booking_date').notNull(),
    startTime: time('start_time').notNull(),
    endTime: time('end_time').notNull(),
    guestsCount: numeric('guests_count', { precision: 8, scale: 0 }).notNull(),
    notes: text('notes'),
    depositStatus: bookingDepositStatus('deposit_status').notNull().default('NOT_REQUIRED'),
    status: bookingStatus('status').notNull().default('PENDING'),
    checkedInAt: timestamp('checked_in_at', { withTimezone: true }),
  },
  (t) => [index('bookings_amenity_date_idx').on(t.amenityId, t.bookingDate), index('bookings_unit_idx').on(t.unitId)]
);

export const amenityCheckIns = pgTable(
  'amenity_check_ins',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clusterId: uuid('cluster_id')
      .notNull()
      .references(() => clusters.id, { onDelete: 'cascade' }),
    unitId: uuid('unit_id')
      .notNull()
      .references(() => units.id, { onDelete: 'cascade' }),
    bookingId: uuid('booking_id').references(() => amenityBookings.id, { onDelete: 'set null' }),
    amenityId: uuid('amenity_id').references(() => amenities.id, { onDelete: 'set null' }),
    unitNumber: text('unit_number').notNull(),
    residentName: text('resident_name').notNull(),
    checkedInBy: uuid('checked_in_by')
      .notNull()
      .references(() => users.id),
    checkedInAt: timestamp('checked_in_at', { withTimezone: true }).notNull().defaultNow(),
    notes: text('notes'),
  },
  (t) => [
    index('amenity_check_ins_cluster_date_idx').on(t.clusterId, t.checkedInAt),
    index('amenity_check_ins_unit_idx').on(t.unitId),
  ]
);
export const parcels = pgTable('parcels', { id: uuid('id').defaultRandom().primaryKey(), unitId: uuid('unit_id').notNull().references(() => units.id), receivedByGuard: uuid('received_by_guard').notNull().references(() => users.id), courierName: text('courier_name').notNull(), trackingCode: text('tracking_code'), photoUrl: text('photo_url'), pickupPin: text('pickup_pin').notNull(), status: parcelStatus('status').notNull().default('IN_GUARD_BOOTH'), deliveredAt: timestamp('delivered_at', { withTimezone: true }), createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow() }, (t) => [index('parcels_unit_idx').on(t.unitId), index('parcels_status_idx').on(t.status)]);
export const visitorPasses = pgTable(
  'visitor_passes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clusterId: uuid('cluster_id')
      .notNull()
      .references(() => clusters.id, { onDelete: 'cascade' }),
    unitId: uuid('unit_id')
      .notNull()
      .references(() => units.id, { onDelete: 'cascade' }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id),
    visitorName: text('visitor_name').notNull(),
    vehiclePlates: text('vehicle_plates'),
    accessType: visitorAccessType('access_type').notNull(),
    validFrom: timestamp('valid_from', { withTimezone: true }).notNull(),
    validUntil: timestamp('valid_until', { withTimezone: true }).notNull(),
    tokenHash: text('token_hash').notNull(),
    qrToken: text('qr_token'),
    visitorType: text('visitor_type').default('VISITA_SOCIAL'),
    usedAt: timestamp('used_at', { withTimezone: true }),
    status: visitorPassStatus('status').notNull().default('ACTIVE'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('visitor_passes_unit_idx').on(t.unitId),
    index('visitor_passes_cluster_validity_idx').on(t.clusterId, t.validFrom, t.validUntil),
  ]
);
export const supportTickets = pgTable('support_tickets', { id: uuid('id').defaultRandom().primaryKey(), unitId: uuid('unit_id').notNull().references(() => units.id), createdBy: uuid('created_by').notNull().references(() => users.id), category: ticketCategory('category').notNull(), officialWarrantyFolio: text('official_warranty_folio'), title: text('title').notNull(), description: text('description').notNull(), photoUrl: text('photo_url'), priority: ticketPriority('priority').notNull().default('MEDIUM'), status: ticketStatus('status').notNull().default('OPEN'), assignedTo: uuid('assigned_to').references(() => users.id), technicianNotes: text('technician_notes'), resolutionConfirmedBy: uuid('resolution_confirmed_by').references(() => users.id), resolutionRating: numeric('resolution_rating', { precision: 1, scale: 0 }), resolutionFeedback: text('resolution_feedback'), createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(), updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(), resolvedAt: timestamp('resolved_at', { withTimezone: true }) }, (t) => [index('tickets_unit_idx').on(t.unitId), index('tickets_status_idx').on(t.status), index('tickets_category_status_idx').on(t.category, t.status), index('tickets_updated_idx').on(t.updatedAt)]);

export type ScopeLevel =
  | 'GLOBAL_TO_TENANTS'
  | 'TENANT_TO_ADMINS'
  | 'CLUSTER_BROADCAST'
  | 'CLUSTER_DIRECT_UNIT'
  | 'CLUSTER_DIRECT_USER';

export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('push_subscriptions_endpoint_idx').on(t.endpoint),
    index('push_subscriptions_user_idx').on(t.userId),
  ]
);

export const announcements = pgTable(
  'announcements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    senderUserId: uuid('sender_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    scopeLevel: text('scope_level').$type<ScopeLevel>().notNull(),
    targetTenantId: uuid('target_tenant_id').references(() => tenants.id, {
      onDelete: 'cascade',
    }),
    targetClusterId: uuid('target_cluster_id').references(() => clusters.id, {
      onDelete: 'cascade',
    }),
    targetUnitId: uuid('target_unit_id').references(() => units.id, {
      onDelete: 'cascade',
    }),
    targetUserId: uuid('target_user_id').references(() => users.id, {
      onDelete: 'cascade',
    }),
    category: text('category').notNull(),
    priority: text('priority').notNull().default('NORMAL'),
    title: text('title').notNull(),
    message: text('message').notNull(),
    actionUrl: text('action_url'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('announcements_cluster_idx').on(t.targetClusterId),
    index('announcements_unit_idx').on(t.targetUnitId),
    index('announcements_user_idx').on(t.targetUserId),
    index('announcements_created_idx').on(t.createdAt),
  ]
);

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    announcementId: uuid('announcement_id').references(() => announcements.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    message: text('message').notNull(),
    category: text('category').notNull(),
    actionUrl: text('action_url'),
    isRead: boolean('is_read').notNull().default(false),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('notifications_user_idx').on(t.userId),
    index('notifications_user_read_idx').on(t.userId, t.isRead),
    index('notifications_created_idx').on(t.createdAt),
  ]
);

export type PushSubscription = typeof pushSubscriptions.$inferSelect;
export type NewPushSubscription = typeof pushSubscriptions.$inferInsert;
export type Announcement = typeof announcements.$inferSelect;
export type NewAnnouncement = typeof announcements.$inferInsert;
export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;

export const tenantRelations = relations(tenants, ({ many }) => ({ developments: many(developments), assignments: many(userAssignments) }));
export const developmentRelations = relations(developments, ({ one, many }) => ({ tenant: one(tenants, { fields: [developments.tenantId], references: [tenants.id] }), clusters: many(clusters) }));
export const clusterRelations = relations(clusters, ({ one, many }) => ({
  development: one(developments, { fields: [clusters.developmentId], references: [developments.id] }),
  billingProfile: one(clusterBillingProfiles, { fields: [clusters.id], references: [clusterBillingProfiles.clusterId] }),
  units: many(units),
  amenities: many(amenities),
  visitorPasses: many(visitorPasses),
  assignments: many(userAssignments),
  announcements: many(announcements),
}));
export const unitRelations = relations(units, ({ one, many }) => ({ cluster: one(clusters, { fields: [units.clusterId], references: [clusters.id] }), invoices: many(maintenanceInvoices), bookings: many(amenityBookings), parcels: many(parcels), visitorPasses: many(visitorPasses), tickets: many(supportTickets), assignments: many(userAssignments), announcements: many(announcements) }));
export const userRelations = relations(users, ({ many }) => ({
  assignments: many(userAssignments),
  receipts: many(paymentReceipts),
  auditLogs: many(financialAuditLogs),
  bookings: many(amenityBookings),
  parcels: many(parcels),
  visitorPasses: many(visitorPasses),
  tickets: many(supportTickets),
  pushSubscriptions: many(pushSubscriptions),
  notifications: many(notifications),
  sentAnnouncements: many(announcements),
}));
export const pushSubscriptionsRelations = relations(pushSubscriptions, ({ one }) => ({
  user: one(users, { fields: [pushSubscriptions.userId], references: [users.id] }),
}));
export const announcementsRelations = relations(announcements, ({ one, many }) => ({
  sender: one(users, { fields: [announcements.senderUserId], references: [users.id] }),
  cluster: one(clusters, { fields: [announcements.targetClusterId], references: [clusters.id] }),
  unit: one(units, { fields: [announcements.targetUnitId], references: [units.id] }),
  targetUser: one(users, { fields: [announcements.targetUserId], references: [users.id] }),
  notifications: many(notifications),
}));
export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, { fields: [notifications.userId], references: [users.id] }),
  announcement: one(announcements, { fields: [notifications.announcementId], references: [announcements.id] }),
}));
