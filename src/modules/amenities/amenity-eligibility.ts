import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import {
  amenities,
  amenityBookings,
  clusters,
  maintenanceInvoices,
  units,
} from '@/shared/db/schema';
import {
  amenityRulesConfigSchema,
  bookingPoliciesSchema,
  defaultBookingPolicies,
  type AmenityRulesConfig,
  type BookingPolicies,
  type ReservationMode,
} from '@/shared/types/core';
import {
  ensureCurrentMonthInvoiceForUnit,
  getClusterOverdueCutoffDateStr,
  getMexicoCurrentDateParts,
} from '@/modules/finance/billing-service';

const SPANISH_MONTHS = [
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

export interface AmenityEligibilityDetails {
  isSolvent: boolean;
  overdueInvoicesCount: number;
  currentBalance: string;
  bookingsThisYear: number;
  maxPerYear: number | null;
  lastBookingDate: string | null;
  monthsSinceLastBooking: number | null;
  cooldownMonths: number | null;
  isWeekend: boolean;
  isTargetNextMonth: boolean;
  isWindowOpen: boolean;
  openingDay: number;
  reservationMode: ReservationMode;
  targetDateOccupied: boolean;
}

export interface AmenityEligibilityResult {
  eligible: boolean;
  reasons: string[];
  details: AmenityEligibilityDetails;
}

export interface PureAmenityEligibilityInput {
  unit: {
    solvencyStatus: 'SOLVENT' | 'DELINQUENT' | string;
    currentBalance: string;
    overdueInvoicesCount: number;
  };
  existingBookings: Array<{
    bookingDate: string; // YYYY-MM-DD
    status: string;
  }>;
  occupiedOnTargetDate?: boolean;
  targetDate?: string; // YYYY-MM-DD
  now?: Date;
  rules?: Partial<AmenityRulesConfig>;
  policies?: Partial<BookingPolicies>;
  enforceWindowForAdmin?: boolean;
}

/**
 * Función pura de evaluación de elegibilidad de reserva de amenidad (ej. Casa Club).
 * Evalúa:
 * 1. Solvencia activa de la vivienda (sin cuotas OVERDUE).
 * 2. Límite anual (`maxPerYear`, default 3) de reservas con estatus CONFIRMED o COMPLETED.
 * 3. Periodo de enfriamiento (`cooldownMonths`, default 3) respecto a la última reserva aprobada/completada.
 * 4. Validación de la fecha objetivo: fin de semana (sábado/domingo), mes próximo y apertura de convocatoria (día >= openingDay).
 */
export function evaluateAmenityBookingEligibility(
  input: PureAmenityEligibilityInput
): AmenityEligibilityResult {
  const reasons: string[] = [];
  const now = input.now ?? new Date();
  const { year: nowY, monthNum: nowM, dayNum: nowD, todayStr } = getMexicoCurrentDateParts(now);

  const mergedPolicies: BookingPolicies = {
    ...defaultBookingPolicies,
    ...input.policies,
    bookingWindow: {
      ...defaultBookingPolicies.bookingWindow,
      ...(input.policies?.bookingWindow ?? {}),
    },
    fairUsage: {
      ...defaultBookingPolicies.fairUsage,
      ...(input.policies?.fairUsage ?? {}),
    },
    requirements: {
      ...defaultBookingPolicies.requirements,
      ...(input.policies?.requirements ?? {}),
    },
  };

  const reservationMode: ReservationMode = mergedPolicies.reservationMode ?? 'INSTANT_FCFS';
  const openingDay =
    mergedPolicies.bookingWindow.openDayOfMonth ??
    input.rules?.open_day_of_prior_month ??
    20;
  const maxPerYear =
    mergedPolicies.fairUsage.maxPerYear !== undefined
      ? mergedPolicies.fairUsage.maxPerYear
      : 3;
  const cooldownMonths =
    mergedPolicies.fairUsage.cooldownMonths !== undefined
      ? mergedPolicies.fairUsage.cooldownMonths
      : 3;
  const availableDays =
    input.rules?.available_days && input.rules.available_days.length > 0
      ? input.rules.available_days
      : [6, 7];

  // Determinar fecha de referencia (targetDate o próximo mes si no se especificó)
  const targetDateStr =
    input.targetDate && /^\d{4}-\d{2}-\d{2}$/.test(input.targetDate)
      ? input.targetDate
      : todayStr;
  const [targetY, targetM, targetD] = targetDateStr.split('-').map(Number);

  // 1. Solvencia de la unidad (sin cuotas OVERDUE)
  const isSolvent =
    input.unit.solvencyStatus === 'SOLVENT' && input.unit.overdueInvoicesCount === 0;
  if (mergedPolicies.requirements.requireSolvency && !isSolvent) {
    const formattedBal = Number(input.unit.currentBalance || 0).toLocaleString('es-MX', {
      minimumFractionDigits: 2,
    });
    reasons.push(
      `Vivienda con adeudo vencido ($${formattedBal} MXN). Debe encontrarse al corriente de pago.`
    );
  }

  // Filtrar reservas históricas aprobadas o completadas
  const confirmedOrCompleted = input.existingBookings
    .filter((b) => b.status === 'CONFIRMED' || b.status === 'COMPLETED')
    .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate));

  // 2. Límite anual en el año de la fecha objetivo (status IN ('CONFIRMED', 'COMPLETED'))
  const bookingsThisYear = confirmedOrCompleted.filter((b) =>
    b.bookingDate.startsWith(`${targetY}-`)
  ).length;

  if (maxPerYear !== null && maxPerYear > 0 && bookingsThisYear >= maxPerYear) {
    reasons.push(
      `Cupo anual agotado: la vivienda ya registra ${bookingsThisYear} de ${maxPerYear} reservas permitidas en ${targetY}.`
    );
  }

  // 3. Periodo de enfriamiento (cooldownMonths, ej. 3 meses)
  let lastBookingDate: string | null = null;
  let monthsSinceLastBooking: number | null = null;

  if (confirmedOrCompleted.length > 0) {
    lastBookingDate = confirmedOrCompleted[0].bookingDate;
    const [lastY, lastM] = lastBookingDate.split('-').map(Number);
    const targetMonthIndex = targetY * 12 + targetM;
    const lastMonthIndex = lastY * 12 + lastM;
    monthsSinceLastBooking = Math.abs(targetMonthIndex - lastMonthIndex);

    if (cooldownMonths !== null && cooldownMonths > 0) {
      // Buscar si alguna reserva confirmada/completada cae dentro de la ventana de enfriamiento
      for (const b of confirmedOrCompleted) {
        const [by, bm] = b.bookingDate.split('-').map(Number);
        const diff = Math.abs(targetMonthIndex - (by * 12 + bm));
        if (diff < cooldownMonths) {
          monthsSinceLastBooking = diff;
          lastBookingDate = b.bookingDate;
          reasons.push(
            `Periodo de enfriamiento activo: la vivienda reservó el ${b.bookingDate} (hace ${diff} mes${diff === 1 ? '' : 'es'}; se requieren al menos ${cooldownMonths} meses entre eventos).`
          );
          break;
        }
      }
    }
  }

  // 4. Validaciones sobre la fecha solicitada (targetDate)
  let isWeekend = true;
  let isTargetNextMonth = true;
  let isWindowOpen = true;
  const targetDateOccupied = Boolean(input.occupiedOnTargetDate);

  if (input.targetDate && /^\d{4}-\d{2}-\d{2}$/.test(input.targetDate)) {
    const dt = new Date(Date.UTC(targetY, targetM - 1, targetD));
    const utcDay = dt.getUTCDay(); // 0 = Domingo, 6 = Sábado
    const isoDay = utcDay === 0 ? 7 : utcDay;
    isWeekend = isoDay === 6 || isoDay === 7;

    if (targetDateStr < todayStr) {
      reasons.push('La fecha seleccionada ya pasó.');
    }

    if (!availableDays.includes(isoDay)) {
      const onlyWeekends =
        availableDays.length === 2 && availableDays.includes(6) && availableDays.includes(7);
      reasons.push(
        onlyWeekends
          ? 'La fecha solicitada debe ser fin de semana (sábado o domingo).'
          : 'La amenidad no está habilitada en el día de la semana seleccionado.'
      );
    }

    if (targetDateOccupied) {
      reasons.push(`La fecha ${targetDateStr} ya se encuentra apartada por otra vivienda.`);
    }

    // Evaluar convocatoria mensual (día 20 para reservar el mes próximo)
    const nextMonthY = nowM === 12 ? nowY + 1 : nowY;
    const nextMonthM = nowM === 12 ? 1 : nowM + 1;
    isTargetNextMonth = targetY === nextMonthY && targetM === nextMonthM;

    if (
      mergedPolicies.bookingWindow.enabled &&
      mergedPolicies.bookingWindow.targetMonth === 'NEXT_MONTH' &&
      input.enforceWindowForAdmin !== false
    ) {
      const priorYear = targetM === 1 ? targetY - 1 : targetY;
      const priorMonth = targetM === 1 ? 12 : targetM - 1;
      const daysInPrior = new Date(Date.UTC(priorYear, priorMonth, 0)).getUTCDate();
      const effectiveOpenDay = Math.min(openingDay, daysInPrior);
      const openDateStr = `${priorYear}-${String(priorMonth).padStart(2, '0')}-${String(effectiveOpenDay).padStart(2, '0')}`;

      if (todayStr < openDateStr) {
        isWindowOpen = false;
        reasons.push(
          `La convocatoria para ${SPANISH_MONTHS[targetM - 1]} ${targetY} abre el día ${effectiveOpenDay} de ${SPANISH_MONTHS[priorMonth - 1]} (actualmente estamos a día ${nowD}).`
        );
      }
    }
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    details: {
      isSolvent,
      overdueInvoicesCount: input.unit.overdueInvoicesCount,
      currentBalance: input.unit.currentBalance,
      bookingsThisYear,
      maxPerYear,
      lastBookingDate,
      monthsSinceLastBooking,
      cooldownMonths,
      isWeekend,
      isTargetNextMonth,
      isWindowOpen,
      openingDay,
      reservationMode,
      targetDateOccupied,
    },
  };
}

/**
 * Consulta en base de datos la unidad, amenidad y reservas históricas y ejecuta `evaluateAmenityBookingEligibility`.
 */
export async function checkAmenityBookingEligibility(
  unitId: string,
  amenityId: string,
  targetDate?: string | Date,
  options?: {
    now?: Date;
    enforceWindowForAdmin?: boolean;
  }
): Promise<AmenityEligibilityResult> {
  const targetDateStr =
    targetDate instanceof Date
      ? targetDate.toISOString().slice(0, 10)
      : typeof targetDate === 'string' && targetDate.trim()
        ? targetDate.trim()
        : undefined;

  const [unitRow] = await db
    .select({
      unit: units,
      clusterGraceDays: clusters.graceDays,
    })
    .from(units)
    .innerJoin(clusters, eq(clusters.id, units.clusterId))
    .where(eq(units.id, unitId))
    .limit(1);

  if (unitRow) {
    await ensureCurrentMonthInvoiceForUnit(unitRow.unit.id, unitRow.unit.clusterId, options?.now);
  }

  const { todayStr } = getMexicoCurrentDateParts(options?.now);
  const overdueCutoffStr = getClusterOverdueCutoffDateStr(
    todayStr,
    unitRow?.clusterGraceDays ?? 0
  );

  const [refreshedUnitRow, overdueRow, amenityRow, unitBookings, targetDateBookings] =
    await Promise.all([
      db.select().from(units).where(eq(units.id, unitId)).limit(1),
      db
        .select({
          overdueCount: sql<number>`count(case when ${maintenanceInvoices.status} = 'OVERDUE' or (${maintenanceInvoices.status} = 'PENDING' and ${maintenanceInvoices.dueDate}::text < ${overdueCutoffStr}) then 1 end)::int`,
        })
        .from(maintenanceInvoices)
        .where(eq(maintenanceInvoices.unitId, unitId)),
      db.select().from(amenities).where(eq(amenities.id, amenityId)).limit(1),
      db
        .select({
          bookingDate: amenityBookings.bookingDate,
          status: sql<string>`${amenityBookings.status}::text`,
        })
        .from(amenityBookings)
        .where(
          and(
            eq(amenityBookings.unitId, unitId),
            eq(amenityBookings.amenityId, amenityId),
            inArray(amenityBookings.status, ['CONFIRMED', 'COMPLETED'])
          )
        )
        .orderBy(desc(amenityBookings.bookingDate)),
      targetDateStr
        ? db
            .select({
              id: amenityBookings.id,
              unitId: amenityBookings.unitId,
            })
            .from(amenityBookings)
            .where(
              and(
                eq(amenityBookings.amenityId, amenityId),
                eq(amenityBookings.bookingDate, targetDateStr),
                inArray(amenityBookings.status, ['CONFIRMED', 'PENDING_APPROVAL'])
              )
            )
            .limit(1)
        : Promise.resolve([]),
    ]);

  const effectiveUnit = refreshedUnitRow[0] ??
    unitRow?.unit ?? {
      solvencyStatus: 'SOLVENT' as const,
      currentBalance: '0.00',
    };
  const overdueInvoicesCount = Number(overdueRow[0]?.overdueCount ?? 0);

  const rawRules = amenityRow[0]?.rulesConfig ?? {};
  const rulesParsed = amenityRulesConfigSchema.safeParse({
    window_mode: rawRules.window_mode ?? 'SPECIFIC_DAY_PRIOR_MONTH',
    available_days: Array.isArray(rawRules.available_days) ? rawRules.available_days : [6, 7],
    max_active_bookings: rawRules.max_active_bookings ?? 1,
    is_full_day: rawRules.is_full_day ?? true,
    open_day_of_prior_month: rawRules.open_day_of_prior_month ?? 20,
    rolling_days_advance: rawRules.rolling_days_advance,
    open_time: rawRules.open_time,
    close_time: rawRules.close_time,
    description: rawRules.description,
  });

  const policiesParsed = bookingPoliciesSchema.safeParse(
    amenityRow[0]?.bookingPolicies ?? defaultBookingPolicies
  );

  return evaluateAmenityBookingEligibility({
    unit: {
      solvencyStatus: effectiveUnit.solvencyStatus,
      currentBalance: effectiveUnit.currentBalance,
      overdueInvoicesCount,
    },
    existingBookings: unitBookings,
    occupiedOnTargetDate: targetDateBookings.length > 0,
    targetDate: targetDateStr,
    now: options?.now,
    rules: rulesParsed.success ? rulesParsed.data : undefined,
    policies: policiesParsed.success ? policiesParsed.data : defaultBookingPolicies,
    enforceWindowForAdmin: options?.enforceWindowForAdmin ?? false,
  });
}

