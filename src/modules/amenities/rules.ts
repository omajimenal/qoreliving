import { and, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { amenityBookings, amenities, clusterMemberships, units } from '@/shared/db/schema';
import { getClusterTodayStr } from '@/shared/lib/timezone';
import {
  amenityRulesConfigSchema,
  bookingPoliciesSchema,
  defaultBookingPolicies,
  type AmenityRulesConfig,
  type BookingPolicies,
} from '@/shared/types/core';

const activeBookingStatuses = ['PENDING', 'PENDING_APPROVAL', 'CONFIRMED'] as const;

const MONTH_NAMES_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

function dateOnly(value: string | Date): Date {
  const raw = value instanceof Date ? value.toISOString().slice(0, 10) : value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new Error('La fecha solicitada no es válida.');
  const parsed = new Date(`${raw}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) throw new Error('La fecha solicitada no es válida.');
  return parsed;
}

function isoToday(): Date {
  const todayStr = getClusterTodayStr();
  return new Date(`${todayStr}T00:00:00.000Z`);
}

function isoDayOfWeek(value: Date): number {
  const day = value.getUTCDay();
  return day === 0 ? 7 : day;
}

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

export type BookingEligibility = {
  unitId: string;
  amenityId: string;
  requestedDate: string;
  rules: AmenityRulesConfig;
  policies: BookingPolicies;
};

export async function validateBookingPolicies({
  unitId,
  amenityId,
  requestedDate,
  policies,
  unit,
  now = new Date(),
}: {
  unitId: string;
  amenityId: string;
  requestedDate: Date;
  policies: BookingPolicies;
  unit: { solvencyStatus: string; currentBalance: string };
  now?: Date;
}): Promise<void> {
  // 1. Requisito de solvencia (solo bloquea si la unidad está en DELINQUENT por adeudo vencido)
  if (policies.requirements.requireSolvency) {
    if (unit.solvencyStatus === 'DELINQUENT') {
      throw new Error('Para apartar amenidades debes encontrarte al corriente con tus cuotas de mantenimiento');
    }
  }

  const reqY = requestedDate.getUTCFullYear();
  const reqM = requestedDate.getUTCMonth() + 1; // 1-12

  // 2. Convocatoria programada (Booking Window)
  if (policies.bookingWindow.enabled) {
    const [openH, openM] = policies.bookingWindow.openTime.split(':').map((v) => parseInt(v, 10) || 0);

    if (policies.bookingWindow.targetMonth === 'NEXT_MONTH') {
      const priorYear = reqM === 1 ? reqY - 1 : reqY;
      const priorMonth = reqM === 1 ? 12 : reqM - 1;
      const daysInPrior = new Date(Date.UTC(priorYear, priorMonth, 0)).getUTCDate();
      const openDay = Math.min(policies.bookingWindow.openDayOfMonth, daysInPrior);
      const openTs = new Date(Date.UTC(priorYear, priorMonth - 1, openDay, openH, openM)).getTime();

      if (now.getTime() < openTs) {
        throw new Error(
          `La convocatoria para reservar en ${MONTH_NAMES_ES[reqM - 1]} abre el día ${openDay} de ${MONTH_NAMES_ES[priorMonth - 1]} a las ${policies.bookingWindow.openTime} hrs.`
        );
      }
    } else {
      // CURRENT_MONTH
      const daysInMonth = new Date(Date.UTC(reqY, reqM, 0)).getUTCDate();
      const openDay = Math.min(policies.bookingWindow.openDayOfMonth, daysInMonth);
      const openTs = new Date(Date.UTC(reqY, reqM - 1, openDay, openH, openM)).getTime();

      if (now.getTime() < openTs) {
        throw new Error(
          `La convocatoria para reservar en ${MONTH_NAMES_ES[reqM - 1]} abre el día ${openDay} de ${MONTH_NAMES_ES[reqM - 1]} a las ${policies.bookingWindow.openTime} hrs.`
        );
      }
    }
  }

  // 3. Asignación equitativa (Fair Usage)
  // 3a. Límite mensual por casa
  if (policies.fairUsage.maxPerMonth !== null && policies.fairUsage.maxPerMonth > 0) {
    const startOfMonth = `${reqY}-${String(reqM).padStart(2, '0')}-01`;
    const daysInMonth = new Date(Date.UTC(reqY, reqM, 0)).getUTCDate();
    const endOfMonth = `${reqY}-${String(reqM).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;

    const [monthlyActive] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(amenityBookings)
      .where(
        and(
          eq(amenityBookings.unitId, unitId),
          eq(amenityBookings.amenityId, amenityId),
          gte(amenityBookings.bookingDate, startOfMonth),
          lte(amenityBookings.bookingDate, endOfMonth),
          inArray(amenityBookings.status, [...activeBookingStatuses])
        )
      );

    if (Number(monthlyActive?.count ?? 0) >= policies.fairUsage.maxPerMonth) {
      throw new Error(
        `Tu vivienda ya alcanzó el límite mensual de ${policies.fairUsage.maxPerMonth} reservación(es) para esta amenidad en ${MONTH_NAMES_ES[reqM - 1]}.`
      );
    }
  }

  // 3b. Límite anual por casa
  if (policies.fairUsage.maxPerYear !== null && policies.fairUsage.maxPerYear > 0) {
    const startOfYear = `${reqY}-01-01`;
    const endOfYear = `${reqY}-12-31`;

    const [yearlyActive] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(amenityBookings)
      .where(
        and(
          eq(amenityBookings.unitId, unitId),
          eq(amenityBookings.amenityId, amenityId),
          gte(amenityBookings.bookingDate, startOfYear),
          lte(amenityBookings.bookingDate, endOfYear),
          inArray(amenityBookings.status, [...activeBookingStatuses, 'COMPLETED'])
        )
      );

    if (Number(yearlyActive?.count ?? 0) >= policies.fairUsage.maxPerYear) {
      throw new Error(
        `Tu vivienda ya alcanzó el límite anual de ${policies.fairUsage.maxPerYear} reservación(es) para esta amenidad en ${reqY}.`
      );
    }
  }

  // 3c. Periodo de enfriamiento entre eventos (cooldown)
  if (policies.fairUsage.cooldownMonths !== null && policies.fairUsage.cooldownMonths > 0) {
    const existingBookings = await db
      .select({ bookingDate: amenityBookings.bookingDate })
      .from(amenityBookings)
      .where(
        and(
          eq(amenityBookings.unitId, unitId),
          eq(amenityBookings.amenityId, amenityId),
          inArray(amenityBookings.status, [...activeBookingStatuses, 'COMPLETED'])
        )
      );

    const requestedMonthIndex = reqY * 12 + reqM;

    for (const b of existingBookings) {
      const [by, bm] = b.bookingDate.split('-').map(Number);
      const bookingMonthIndex = by * 12 + bm;
      const monthDiff = Math.abs(requestedMonthIndex - bookingMonthIndex);

      if (monthDiff < policies.fairUsage.cooldownMonths) {
        throw new Error(
          `Existe un periodo de enfriamiento obligatorio de ${policies.fairUsage.cooldownMonths} mes(es) entre reservaciones para esta amenidad.`
        );
      }
    }
  }
}

export async function validateBookingEligibility({
  unitId,
  amenityId,
  requestedDate,
  isOfficialEvent = false,
  userId,
}: {
  unitId: string;
  amenityId: string;
  requestedDate: string | Date;
  isOfficialEvent?: boolean;
  userId?: string;
}): Promise<BookingEligibility> {
  const [record] = await db
    .select({ unit: units, amenity: amenities })
    .from(units)
    .innerJoin(amenities, eq(amenities.clusterId, units.clusterId))
    .where(and(eq(units.id, unitId), eq(amenities.id, amenityId), eq(amenities.isActive, true)))
    .limit(1);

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
    description: rawRules.description,
  });

  const policies = bookingPoliciesSchema.parse(
    record.amenity.bookingPolicies ?? defaultBookingPolicies
  );

  const availableDays = rules.available_days ?? [1, 2, 3, 4, 5, 6, 7];
  const requested = dateOnly(requestedDate);

  // Validaciones del motor configurable de políticas
  await validateBookingPolicies({
    unitId,
    amenityId,
    requestedDate: requested,
    policies,
    unit: record.unit,
  });

  // Ventana clásica y disponibilidad semanal
  validateWindow(rules, requested, isoToday());
  const requestedDay = isoDayOfWeek(requested);
  const isWeekday = requestedDay >= 1 && requestedDay <= 5;

  if (!availableDays.includes(requestedDay)) {
    if (isOfficialEvent && isWeekday) {
      // Verificar si el usuario o unidad tiene facultades de comité
      const [membership] = await db
        .select({ canHostCommunityEvents: clusterMemberships.canHostCommunityEvents })
        .from(clusterMemberships)
        .where(
          and(
            eq(clusterMemberships.clusterId, record.unit.clusterId),
            userId ? eq(clusterMemberships.userId, userId) : sql`true`,
            eq(clusterMemberships.canHostCommunityEvents, true)
          )
        )
        .limit(1);

      if (!membership?.canHostCommunityEvents) {
        throw new Error('Solo los integrantes autorizados de la Mesa Directiva pueden reservar eventos entre semana.');
      }
    } else {
      throw new Error('La amenidad no está disponible el día seleccionado.');
    }
  }

  // Límite de reservaciones activas concurrentes
  const [active] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(amenityBookings)
    .where(
      and(
        eq(amenityBookings.unitId, unitId),
        eq(amenityBookings.amenityId, amenityId),
        inArray(amenityBookings.status, [...activeBookingStatuses])
      )
    );

  if (Number(active?.count ?? 0) >= rules.max_active_bookings) {
    throw new Error(`Esta unidad ya alcanzó el límite de ${rules.max_active_bookings} reservación(es) activa(s).`);
  }

  // Ocupación día completo
  if (rules.is_full_day) {
    const [occupied] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(amenityBookings)
      .where(
        and(
          eq(amenityBookings.amenityId, amenityId),
          eq(amenityBookings.bookingDate, requested.toISOString().slice(0, 10)),
          inArray(amenityBookings.status, [...activeBookingStatuses])
        )
      );

    if (Number(occupied?.count ?? 0) > 0) {
      throw new Error('La amenidad ya está reservada para la fecha seleccionada.');
    }
  }

  return {
    unitId,
    amenityId,
    requestedDate: requested.toISOString().slice(0, 10),
    rules,
    policies,
  };
}
