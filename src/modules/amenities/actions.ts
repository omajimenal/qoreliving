'use server';

import { and, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/shared/db/client';
import { amenityBookings, amenities, units, users } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { amenityRulesConfigSchema, type AmenityRulesConfig } from '@/shared/types/core';
import { validateBookingEligibility } from './rules';

const timeSchema = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/);
const bookingInputSchema = z.object({ unitId: z.string().uuid(), amenityId: z.string().uuid(), bookingDate: z.string().date(), startTime: timeSchema, endTime: timeSchema, notes: z.string().trim().max(1000).optional() });
export type AmenityActionResult = { ok: true; message: string; bookingId?: string } | { ok: false; message: string };

const fallbackAmenities = [
  { id: '10000000-0000-4000-8000-000000000031', clusterId: '10000000-0000-4000-8000-000000000003', name: 'Casa Club', category: 'CLUBHOUSE' as const, description: 'Espacio comunitario para reuniones y eventos.', capacity: '50', requiresApproval: true, isActive: true, rulesConfig: { booking_mode: 'day' as const, window_mode: 'SPECIFIC_DAY_PRIOR_MONTH' as const, open_day_of_prior_month: 20, available_days: [6, 7], max_active_bookings: 1, is_full_day: true, open_time: '10:00', close_time: '22:00' } },
  { id: '10000000-0000-4000-8000-000000000032', clusterId: '10000000-0000-4000-8000-000000000003', name: 'Asadores', category: 'GRILL' as const, description: 'Área de asadores disponible para convivencias.', capacity: '20', requiresApproval: true, isActive: true, rulesConfig: { booking_mode: 'slot' as const, window_mode: 'ROLLING_DAYS' as const, rolling_days_advance: 15, available_days: [5, 6, 7], max_active_bookings: 1, is_full_day: false, open_time: '09:00', close_time: '18:00' } },
  { id: '10000000-0000-4000-8000-000000000033', clusterId: '10000000-0000-4000-8000-000000000003', name: 'Alberca', category: 'POOL' as const, description: 'Alberca común con acceso sujeto a solvencia.', capacity: '40', requiresApproval: false, isActive: true, rulesConfig: { booking_mode: 'slot' as const, window_mode: 'OPEN_ALWAYS' as const, available_days: [1, 2, 3, 4, 5, 6, 7], max_active_bookings: 1, is_full_day: false, open_time: '08:00', close_time: '20:00' } }
];

export async function getAmenitiesForCluster(clusterId: string, allowDevFallback = false) {
  const context = await getCurrentClusterContext(allowDevFallback ? 'admin' : 'protected');
  if (context.clusterId !== clusterId) throw new Error('El clúster no pertenece a la sesión actual.');
  try {
    const rows = await db.select().from(amenities).where(and(eq(amenities.clusterId, clusterId), eq(amenities.isActive, true))).orderBy(amenities.name);
    return rows.length > 0 ? rows : fallbackAmenities;
  } catch (err) {
    console.warn('Advertencia DB al consultar amenidades (usando fallback):', err);
    return fallbackAmenities;
  }
}

export async function getAmenityDetails(amenityId: string) {
  const context = await getCurrentClusterContext();
  try {
    const [amenity] = await db.select().from(amenities).where(and(eq(amenities.id, amenityId), eq(amenities.clusterId, context.clusterId), eq(amenities.isActive, true))).limit(1);
    if (amenity) return amenity;
  } catch (err) {
    console.warn('Advertencia DB al consultar detalle de amenidad:', err);
  }
  const fallback = fallbackAmenities.find((item) => item.id === amenityId) ?? fallbackAmenities[0];
  return fallback;
}

function isoDatePart(value: number): string { return String(value).padStart(2, '0'); }

export async function getBookedDatesForAmenity(amenityId: string, month: number, year: number): Promise<string[]> {
  const context = await getCurrentClusterContext('resident');
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000 || year > 9999) return [];
  const startDate = `${year}-${isoDatePart(month)}-01`;
  const endDate = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  const rows = await db.select({ bookingDate: amenityBookings.bookingDate }).from(amenityBookings).innerJoin(amenities, eq(amenityBookings.amenityId, amenities.id)).where(and(eq(amenityBookings.amenityId, amenityId), eq(amenities.clusterId, context.clusterId), gte(amenityBookings.bookingDate, startDate), lte(amenityBookings.bookingDate, endDate), inArray(amenityBookings.status, ['CONFIRMED', 'PENDING_APPROVAL'])));
  return [...new Set(rows.map((row) => row.bookingDate))];
}

export async function requestBooking(input: { unitId: string; amenityId: string; bookingDate: string; startTime: string; endTime: string; notes?: string }): Promise<AmenityActionResult> {
  try {
    const context = await getCurrentClusterContext('resident');
    if (context.unitId !== input.unitId) return { ok: false, message: 'La unidad no corresponde a la sesión activa.' };
    const parsed = bookingInputSchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: 'Los datos de la reservación no son válidos.' };
    if (parsed.data.endTime <= parsed.data.startTime) return { ok: false, message: 'La hora final debe ser posterior a la hora inicial.' };
    const eligibility = await validateBookingEligibility({ unitId: parsed.data.unitId, amenityId: parsed.data.amenityId, requestedDate: parsed.data.bookingDate });
    const result = await db.transaction(async (tx) => {
      const [amenity] = await tx.select().from(amenities).where(and(eq(amenities.id, parsed.data.amenityId), eq(amenities.clusterId, context.clusterId), eq(amenities.isActive, true))).for('update').limit(1);
      if (!amenity) throw new Error('Amenidad no encontrada.');
      const status = amenity.requiresApproval ? 'PENDING_APPROVAL' as const : 'CONFIRMED' as const;
      const startTime = eligibility.rules.is_full_day ? (eligibility.rules.open_time ?? '00:00:00') : parsed.data.startTime;
      const endTime = eligibility.rules.is_full_day ? (eligibility.rules.close_time ?? '23:59:59') : parsed.data.endTime;
      const [occupied] = await tx.select({ count: sql<number>`count(*)::int` }).from(amenityBookings).where(and(eq(amenityBookings.amenityId, amenity.id), eq(amenityBookings.bookingDate, eligibility.requestedDate), inArray(amenityBookings.status, ['CONFIRMED', 'PENDING_APPROVAL'])));
      if (Number(occupied?.count ?? 0) > 0) throw new Error('Esta fecha ya fue apartada por otro vecino');
      const [booking] = await tx.insert(amenityBookings).values({ amenityId: amenity.id, unitId: parsed.data.unitId, reservedBy: context.userId, bookingDate: eligibility.requestedDate, startTime, endTime, guestsCount: '1', notes: parsed.data.notes?.trim() || null, depositStatus: 'NOT_REQUIRED', status }).returning({ id: amenityBookings.id });
      return { id: booking.id, status };
    });
    return { ok: true, message: result.status === 'PENDING_APPROVAL' ? 'Solicitud enviada para aprobación.' : 'Reservación confirmada.', bookingId: result.id };
  } catch (error) { return { ok: false, message: error instanceof Error ? error.message : 'No fue posible solicitar la reservación.' }; }
}

export async function updateAmenityRules(amenityId: string, rulesConfig: AmenityRulesConfig, capacity?: number, requiresApproval?: boolean): Promise<AmenityActionResult> {
  try {
    const context = await requireFinanceAdminContext();
    const parsed = amenityRulesConfigSchema.safeParse(rulesConfig);
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Configuración de reglas inválida.' };
    if (capacity !== undefined && (!Number.isInteger(capacity) || capacity < 1)) return { ok: false, message: 'El aforo debe ser un entero positivo.' };
    const [updated] = await db.update(amenities).set({ rulesConfig: parsed.data, capacity: capacity === undefined ? undefined : String(capacity), requiresApproval }).where(and(eq(amenities.id, amenityId), eq(amenities.clusterId, context.clusterId))).returning({ id: amenities.id });
    if (!updated) return { ok: false, message: 'Amenidad no encontrada.' };
    return { ok: true, message: 'Reglas de amenidad actualizadas.' };
  } catch (error) { return { ok: false, message: error instanceof Error ? error.message : 'No fue posible actualizar las reglas.' }; }
}

export async function getPendingBookings(allowDevFallback = false) {
  const context = await requireFinanceAdminContext(allowDevFallback);
  try {
    return await db.select({ booking: amenityBookings, amenity: amenities, unit: units, resident: users }).from(amenityBookings).innerJoin(amenities, eq(amenityBookings.amenityId, amenities.id)).innerJoin(units, eq(amenityBookings.unitId, units.id)).innerJoin(users, eq(amenityBookings.reservedBy, users.id)).where(and(eq(amenities.clusterId, context.clusterId), eq(amenityBookings.status, 'PENDING_APPROVAL'))).orderBy(desc(amenityBookings.bookingDate));
  } catch (err) {
    console.warn('Advertencia DB al consultar reservaciones pendientes:', err);
    return [];
  }
}

export async function reviewBooking(bookingId: string, decision: 'APPROVE' | 'REJECT'): Promise<AmenityActionResult> {
  try {
    const context = await requireFinanceAdminContext();
    const [booking] = await db.select({ id: amenityBookings.id }).from(amenityBookings).innerJoin(amenities, eq(amenityBookings.amenityId, amenities.id)).where(and(eq(amenityBookings.id, bookingId), eq(amenities.clusterId, context.clusterId), eq(amenityBookings.status, 'PENDING_APPROVAL'))).limit(1);
    if (!booking) return { ok: false, message: 'La solicitud ya fue procesada o no existe.' };
    const [updated] = await db.update(amenityBookings).set({ status: decision === 'APPROVE' ? 'CONFIRMED' : 'REJECTED' }).where(and(eq(amenityBookings.id, booking.id), eq(amenityBookings.status, 'PENDING_APPROVAL'))).returning({ id: amenityBookings.id });
    if (!updated) return { ok: false, message: 'La solicitud ya fue procesada.' };
    return { ok: true, message: decision === 'APPROVE' ? 'Reservación aprobada.' : 'Reservación rechazada.' };
  } catch (error) { return { ok: false, message: error instanceof Error ? error.message : 'No fue posible revisar la solicitud.' }; }
}
