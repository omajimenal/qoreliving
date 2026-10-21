import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { amenityBookings, amenities, units } from '@/shared/db/schema';
import { amenityRulesConfigSchema, type AmenityRulesConfig } from '@/shared/types/core';

const activeBookingStatuses = ['PENDING', 'PENDING_APPROVAL', 'CONFIRMED'] as const;

function dateOnly(value: string | Date): Date {
  const raw = value instanceof Date ? value.toISOString().slice(0, 10) : value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new Error('La fecha solicitada no es válida.');
  const parsed = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) throw new Error('La fecha solicitada no es válida.');
  return parsed;
}

function isoToday(): Date { const now = new Date(); return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())); }
function isoDayOfWeek(value: Date): number { const day = value.getUTCDay(); return day === 0 ? 7 : day; }

function validateWindow(rules: AmenityRulesConfig, requested: Date, today: Date): void {
  if (requested < today) throw new Error('No puedes solicitar una reservación en una fecha pasada.');
  if (rules.window_mode === 'OPEN_ALWAYS') return;
  if (rules.window_mode === 'SPECIFIC_DAY_PRIOR_MONTH') {
    const openingDay = rules.open_day_of_prior_month ?? 1;
    const opening = new Date(Date.UTC(requested.getUTCFullYear(), requested.getUTCMonth() - 1, openingDay));
    if (today < opening) throw new Error(`La convocatoria para este mes abre el día ${openingDay} del mes anterior a las 00:00 hrs`);
  }
  if (rules.window_mode === 'ROLLING_DAYS') {
    const maxDate = new Date(today);
    maxDate.setUTCDate(maxDate.getUTCDate() + (rules.rolling_days_advance ?? 0));
    if (requested > maxDate) throw new Error(`Solo puedes reservar con ${rules.rolling_days_advance ?? 0} días de anticipación`);
  }
}

export type BookingEligibility = { unitId: string; amenityId: string; requestedDate: string; rules: AmenityRulesConfig };

export async function validateBookingEligibility({ unitId, amenityId, requestedDate }: { unitId: string; amenityId: string; requestedDate: string | Date }): Promise<BookingEligibility> {
  const [record] = await db.select({ unit: units, amenity: amenities }).from(units).innerJoin(amenities, eq(amenities.clusterId, units.clusterId)).where(and(eq(units.id, unitId), eq(amenities.id, amenityId), eq(amenities.isActive, true))).limit(1);
  if (!record) throw new Error('La amenidad o la unidad no están disponibles.');
  const rawRules = record.amenity.rulesConfig ?? {};
  const rules = amenityRulesConfigSchema.parse({
    window_mode: rawRules.window_mode ?? 'OPEN_ALWAYS',
    available_days: Array.isArray(rawRules.available_days) ? rawRules.available_days : [1, 2, 3, 4, 5, 6, 7],
    max_active_bookings: rawRules.max_active_bookings ?? 1,
    is_full_day: rawRules.is_full_day ?? false,
    open_day_of_prior_month: rawRules.open_day_of_prior_month,
    rolling_days_advance: rawRules.rolling_days_advance,
    open_time: rawRules.open_time,
    close_time: rawRules.close_time,
    description: rawRules.description
  });
  const availableDays = rules.available_days ?? [1, 2, 3, 4, 5, 6, 7];
  if (record.unit.solvencyStatus === 'DELINQUENT' || Number(record.unit.currentBalance) > 0) throw new Error('Para apartar amenidades debes encontrarte al corriente con tus cuotas de mantenimiento');
  const requested = dateOnly(requestedDate);
  validateWindow(rules, requested, isoToday());
  if (!availableDays.includes(isoDayOfWeek(requested))) throw new Error('La amenidad no está disponible el día seleccionado.');
  const [active] = await db.select({ count: sql<number>`count(*)::int` }).from(amenityBookings).where(and(eq(amenityBookings.unitId, unitId), eq(amenityBookings.amenityId, amenityId), inArray(amenityBookings.status, [...activeBookingStatuses])));
  if (Number(active?.count ?? 0) >= rules.max_active_bookings) throw new Error(`Esta unidad ya alcanzó el límite de ${rules.max_active_bookings} reservación(es) activa(s).`);
  if (rules.is_full_day) {
    const [occupied] = await db.select({ count: sql<number>`count(*)::int` }).from(amenityBookings).where(and(eq(amenityBookings.amenityId, amenityId), eq(amenityBookings.bookingDate, requested.toISOString().slice(0, 10)), inArray(amenityBookings.status, [...activeBookingStatuses])));
    if (Number(occupied?.count ?? 0) > 0) throw new Error('La amenidad ya está reservada para la fecha seleccionada.');
  }
  return { unitId, amenityId, requestedDate: requested.toISOString().slice(0, 10), rules };
}
