import type { BookingPolicies } from '@/shared/types/core';

export interface BookingDateOption {
  value: string; // YYYY-MM-DD
  dateDisplay: string; // DD/MM/YYYY (Día)
  dayOfWeek: number; // 1-7 (1 = Lunes, 7 = Domingo)
  dayName: string;
  isWeekday: boolean;
  isStandardAvailable: boolean;
  status: 'AVAILABLE' | 'BOOKED' | 'HOLD' | 'QUOTA_EXCEEDED';
  disabled: boolean;
  label: string;
}

export interface BuildBookingDateOptionsInput {
  policies: BookingPolicies;
  rules: {
    available_days?: number[];
  };
  activeBookings: Array<{
    bookingDate: string;
    status: 'CONFIRMED' | 'PENDING_APPROVAL' | 'PENDING';
    unitId: string;
  }>;
  currentUnitId?: string;
  now?: Date;
  canHostCommunityEvents?: boolean;
}

const SPANISH_DAY_NAMES = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
];

export function buildBookingDateOptions(
  input: BuildBookingDateOptionsInput,
  isOfficialEvent = false
): BookingDateOption[] {
  const now = input.now ?? new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-11
  const currentDay = now.getDate();

  const bookingWindow = input.policies.bookingWindow;
  let dates: Date[] = [];

  if (bookingWindow?.enabled) {
    const openDay = bookingWindow.openDayOfMonth ?? 20;

    if (bookingWindow.targetMonth === 'NEXT_MONTH') {
      // Si estamos a día openDay+ del mes corriente, las fechas a ofrecer pertenecen
      // estrictamente al mes entrante (ej. Noviembre si estamos a finales de Octubre).
      const targetYear = currentMonth === 11 ? currentYear + 1 : currentYear;
      const targetMonth = currentMonth === 11 ? 0 : currentMonth + 1;
      const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();

      for (let day = 1; day <= lastDayOfTargetMonth; day++) {
        dates.push(new Date(Date.UTC(targetYear, targetMonth, day)));
      }
    } else {
      // CURRENT_MONTH
      const lastDayOfMonth = new Date(Date.UTC(currentYear, currentMonth + 1, 0)).getUTCDate();
      const startDay = Math.min(currentDay, lastDayOfMonth);
      for (let day = startDay; day <= lastDayOfMonth; day++) {
        dates.push(new Date(Date.UTC(currentYear, currentMonth, day)));
      }
    }
  } else {
    // Si no tiene convocatoria programada, ofrecer los próximos 60 días
    for (let offset = 0; offset < 60; offset++) {
      const d = new Date(Date.UTC(currentYear, currentMonth, currentDay + offset));
      dates.push(d);
    }
  }

  const standardAvailableDays = input.rules.available_days && input.rules.available_days.length > 0
    ? input.rules.available_days
    : [6, 7];

  // Evaluar cupo mensual por vivienda
  const maxPerMonth = input.policies.fairUsage?.maxPerMonth;
  const userBookedMonths = new Set<string>();

  if (maxPerMonth && maxPerMonth > 0 && input.currentUnitId) {
    const userBookingsCountByMonth = new Map<string, number>();
    for (const b of input.activeBookings) {
      if (b.unitId === input.currentUnitId) {
        const monthKey = b.bookingDate.slice(0, 7); // YYYY-MM
        const count = (userBookingsCountByMonth.get(monthKey) ?? 0) + 1;
        userBookingsCountByMonth.set(monthKey, count);
        if (count >= maxPerMonth) {
          userBookedMonths.add(monthKey);
        }
      }
    }
  }

  const options: BookingDateOption[] = [];

  for (const date of dates) {
    const yyyy = date.getUTCFullYear();
    const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(date.getUTCDate()).padStart(2, '0');
    const value = `${yyyy}-${mm}-${dd}`;
    const monthKey = `${yyyy}-${mm}`;

    const rawDay = date.getUTCDay(); // 0 = Domingo, 1 = Lunes...
    const dayOfWeek = rawDay === 0 ? 7 : rawDay;
    const dayName = SPANISH_DAY_NAMES[dayOfWeek - 1];
    const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;
    const isStandardAvailable = standardAvailableDays.includes(dayOfWeek);

    // Filtro: Si no es evento oficial, sólo mostrar días habilitados en amenidad (ej. Sábados y Domingos)
    // Si es evento oficial, se desbloquean los días entre semana (Lunes a Viernes)
    if (!isOfficialEvent && !isStandardAvailable) {
      continue;
    }

    const dateDisplay = `${dd}/${mm}/${yyyy} (${dayName})`;

    // Revisar estatus de ocupación
    const bookingsOnDate = input.activeBookings.filter((b) => b.bookingDate === value);
    const hasConfirmed = bookingsOnDate.some((b) => b.status === 'CONFIRMED');
    const hasHold = bookingsOnDate.some(
      (b) => b.status === 'PENDING_APPROVAL' || b.status === 'PENDING'
    );
    const hasReachedMonthlyQuota = userBookedMonths.has(monthKey);

    let status: BookingDateOption['status'] = 'AVAILABLE';
    let disabled = false;
    let label = `${dateDisplay} — Disponible`;

    if (hasConfirmed) {
      status = 'BOOKED';
      disabled = true;
      label = `${dateDisplay} — Apartado`;
    } else if (hasHold) {
      status = 'HOLD';
      disabled = true;
      label = `${dateDisplay} — En proceso (HOLD)`;
    } else if (hasReachedMonthlyQuota) {
      status = 'QUOTA_EXCEEDED';
      disabled = true;
      label = `${dateDisplay} — No elegible (Cupo mensual de ${maxPerMonth} evento cubierto)`;
    }

    options.push({
      value,
      dateDisplay,
      dayOfWeek,
      dayName,
      isWeekday,
      isStandardAvailable,
      status,
      disabled,
      label,
    });
  }

  return options;
}
