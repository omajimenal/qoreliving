import { and, eq } from 'drizzle-orm';
import Link from 'next/link';
import { ArrowLeft, CalendarDays, Clock, Coins, Scale, ShieldCheck, Users } from 'lucide-react';
import { db } from '@/shared/db/client';
import { clusterMemberships, units } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { ensureCurrentMonthInvoiceForUnit } from '@/modules/finance/billing-service';
import { getAmenityDetails, getBookingsWithStatusForAmenity } from '@/modules/amenities/actions';
import { ResidentBookingForm } from '@/modules/amenities/resident-booking-form';
import { defaultBookingPolicies, type AmenityRulesConfig, type BookingPolicies } from '@/shared/types/core';
import type { BuildBookingDateOptionsInput } from '@/modules/amenities/booking-dates';

export const dynamic = 'force-dynamic';
const dayNames = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export default async function AmenityDetailsPage({ params }: { params: { id: string } }) {
  const context = await getCurrentClusterContext('resident');
  const amenity = await getAmenityDetails(params.id);
  const rawRules = amenity.rulesConfig as
    | (Partial<AmenityRulesConfig> & {
        booking_mode?: 'OPEN' | 'APPROVAL_REQUIRED';
        capacity?: number;
      })
    | null
    | undefined;

  const availableDays: number[] = Array.isArray(rawRules?.available_days)
    ? rawRules.available_days
    : [1, 2, 3, 4, 5, 6, 7];

  const rules = {
    booking_mode:
      rawRules?.booking_mode ?? (amenity.requiresApproval ? 'APPROVAL_REQUIRED' : 'OPEN'),
    window_mode: rawRules?.window_mode ?? 'OPEN_ALWAYS',
    capacity: Number(rawRules?.capacity ?? amenity.capacity ?? 0),
    max_active_bookings: rawRules?.max_active_bookings ?? 1,
    available_days: availableDays,
    open_day_of_prior_month: rawRules?.open_day_of_prior_month,
    rolling_days_advance: rawRules?.rolling_days_advance,
    is_full_day: rawRules?.is_full_day ?? false,
    open_time: rawRules?.open_time,
    close_time: rawRules?.close_time,
  };

  let unit: Array<{
    id: string;
    solvencyStatus: 'SOLVENT' | 'DELINQUENT';
    currentBalance: string;
  }> = [
    {
      id: context.unitId ?? '10000000-0000-4000-8000-000000000011',
      solvencyStatus: 'SOLVENT',
      currentBalance: '0.00',
    },
  ];

  if (context.unitId) {
    try {
      await ensureCurrentMonthInvoiceForUnit(context.unitId, context.clusterId);
      const rows = await db.select().from(units).where(eq(units.id, context.unitId)).limit(1);
      if (rows.length > 0) unit = rows;
    } catch (err) {
      console.warn('Advertencia DB al consultar unidad:', err);
    }
  }

  const policies = (amenity.bookingPolicies as BookingPolicies | null) ?? defaultBookingPolicies;
  const requiresSolvency = policies.requirements?.requireSolvency ?? true;
  const isDelinquent = !unit[0] || unit[0].solvencyStatus === 'DELINQUENT';
  const blocked = requiresSolvency && isDelinquent;

  // Consultar facultades comunitarias / comité de la sesión actual
  let canHostCommunityEvents = false;
  if (context.userId && context.clusterId) {
    try {
      const [membership] = await db
        .select({
          canHostCommunityEvents: clusterMemberships.canHostCommunityEvents,
          committeeRole: clusterMemberships.committeeRole,
        })
        .from(clusterMemberships)
        .where(
          and(
            eq(clusterMemberships.userId, context.userId),
            eq(clusterMemberships.clusterId, context.clusterId)
          )
        )
        .limit(1);
      canHostCommunityEvents = membership?.canHostCommunityEvents ?? false;
    } catch (err) {
      console.warn('Advertencia DB al consultar membresía comunitaria:', err);
    }
  }

  // Consultar reservaciones activas (con estatus CONFIRMED, PENDING_APPROVAL, PENDING)
  const activeBookings = await getBookingsWithStatusForAmenity(params.id);

  const dateOptionsInput: BuildBookingDateOptionsInput = {
    policies,
    rules: {
      available_days: availableDays,
    },
    activeBookings,
    currentUnitId: unit[0]?.id,
    canHostCommunityEvents,
  };

  return (
    <main className="min-h-screen bg-transparent p-3 sm:p-6 md:p-8 text-slate-900 dark:text-slate-100 pb-24">
      <div className="mx-auto max-w-4xl space-y-4">
        <Link
          className="inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 text-xs font-bold text-slate-700 dark:text-slate-300 liquid-glass-subtle hover:bg-white dark:hover:bg-slate-800 active:scale-95 transition-all liquid-pill shadow-xs"
          href="/residente/amenidades"
        >
          <ArrowLeft size={15} />
          <span>Volver a amenidades</span>
        </Link>

        <section className="rounded-[2.5rem] liquid-glass-elevated border border-white/85 dark:border-white/10 p-6 sm:p-8 shadow-2xl">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 liquid-glass-subtle border border-emerald-500/20 text-[10px] font-bold uppercase tracking-[0.2em] text-[#00875a] dark:text-emerald-400 mb-2">
                <span>Amenidad</span>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span>{amenity.category}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">{amenity.name}</h1>
            </div>
            {amenity.requiresApproval && (
              <span className="rounded-full border border-amber-500/30 bg-amber-50/80 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 px-3.5 py-1 text-xs font-bold liquid-pill shadow-xs">
                Requiere aprobación
              </span>
            )}
          </div>

          <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {amenity.description ?? 'Disfruta este espacio de tu comunidad.'}
          </p>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-[1.75rem] liquid-glass-subtle p-4 flex flex-col justify-between border border-white/70 dark:border-white/10">
              <div className="flex items-center justify-between">
                <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Aforo</p>
                <Users className="text-blue-700 dark:text-blue-400" size={16} />
              </div>
              <p className="mt-2 text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">{rules.capacity} personas</p>
            </div>
            <div className="rounded-[1.75rem] liquid-glass-subtle p-4 flex flex-col justify-between border border-white/70 dark:border-white/10">
              <div className="flex items-center justify-between">
                <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Horario</p>
                <CalendarDays className="text-slate-600 dark:text-slate-400" size={16} />
              </div>
              <p className="mt-2 text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                {rules.open_time ?? 'Todo el día'}
                {rules.close_time ? `–${rules.close_time}` : ''}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-[1.75rem] liquid-glass-subtle p-4 flex flex-col justify-between border border-white/70 dark:border-white/10">
              <div className="flex items-center justify-between">
                <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Apertura</p>
                <Clock className="text-amber-600 dark:text-amber-400" size={16} />
              </div>
              <p className="mt-2 text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                {rules.window_mode === 'OPEN_ALWAYS'
                  ? 'Todo el año'
                  : rules.window_mode === 'ROLLING_DAYS'
                  ? `${rules.rolling_days_advance ?? 0} días`
                  : `Día ${rules.open_day_of_prior_month ?? 1} previo`}
              </p>
            </div>
          </div>

          <div className="mt-7">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Días disponibles</h2>
            <div className="mt-3 grid grid-cols-7 gap-2">
              {dayNames.map((day, index) => {
                const enabled = availableDays.includes(index + 1);
                return (
                  <div
                    className={`rounded-2xl border p-2 text-center text-xs font-bold transition-all liquid-pill ${
                      enabled
                        ? 'border-emerald-500/30 bg-emerald-50/90 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-500/40'
                        : 'border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400'
                    }`}
                    key={day}
                  >
                    <div className="text-base">{enabled ? '✓' : '✕'}</div>
                    <div className="mt-1">{day}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {blocked && (
            <div className="mt-7 rounded-2xl border border-rose-300/70 dark:border-rose-800 bg-rose-50/90 dark:bg-rose-950/40 p-4 text-xs sm:text-sm font-bold text-rose-800 dark:text-rose-300 liquid-glass-subtle">
              Para apartar amenidades debes encontrarte al corriente con tus cuotas de mantenimiento.
            </div>
          )}

          {/* POLÍTICAS DE RESERVA Y ASIGNACIÓN EQUITATIVA */}
          {(policies.bookingWindow?.enabled ||
            policies.fairUsage?.maxPerMonth ||
            policies.fairUsage?.maxPerYear ||
            policies.fairUsage?.cooldownMonths ||
            policies.requirements?.depositRequired ||
            Number(policies.requirements?.rentalFee ?? 0) > 0) && (
            <div className="mt-6 rounded-[2rem] border border-blue-200/80 dark:border-blue-900/60 liquid-glass-subtle p-4 sm:p-5 text-xs text-slate-700 dark:text-slate-300 shadow-xs">
              <div className="flex items-center gap-2 font-extrabold text-slate-900 dark:text-white mb-3">
                <Scale className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                <span>Políticas de Reserva y Uso Equitativo</span>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                {policies.bookingWindow?.enabled && (
                  <span className="rounded-full border border-blue-300/80 dark:border-blue-800 bg-blue-50/90 dark:bg-blue-950/40 px-3 py-1 text-blue-800 dark:text-blue-300 font-semibold liquid-pill">
                    🗓️ Convocatoria: Abre el día {policies.bookingWindow.openDayOfMonth} a las {policies.bookingWindow.openTime} hrs ({policies.bookingWindow.targetMonth === 'NEXT_MONTH' ? 'mes anterior' : 'mes en curso'})
                  </span>
                )}
                {policies.fairUsage?.maxPerMonth !== null && policies.fairUsage?.maxPerMonth !== undefined && (
                  <span className="rounded-full border border-slate-300/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 px-3 py-1 text-slate-800 dark:text-slate-200 font-semibold liquid-pill">
                    ⚖️ Máx. {policies.fairUsage.maxPerMonth} evento(s) al mes por casa
                  </span>
                )}
                {policies.fairUsage?.maxPerYear !== null && policies.fairUsage?.maxPerYear !== undefined && (
                  <span className="rounded-full border border-slate-300/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 px-3 py-1 text-slate-800 dark:text-slate-200 font-semibold liquid-pill">
                    📅 Máx. {policies.fairUsage.maxPerYear} evento(s) al año
                  </span>
                )}
                {policies.fairUsage?.cooldownMonths !== null && policies.fairUsage?.cooldownMonths !== undefined && (
                  <span className="rounded-full border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-1 text-amber-800 dark:text-amber-300 font-semibold liquid-pill">
                    ⏳ Enfriamiento: {policies.fairUsage.cooldownMonths} mes(es) entre reservaciones
                  </span>
                )}
                {policies.requirements?.depositRequired && (
                  <span className="rounded-full border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 text-emerald-800 dark:text-emerald-300 font-semibold liquid-pill">
                    🛡️ Depósito en garantía: ${Number(policies.requirements.depositAmount).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </span>
                )}
                {Number(policies.requirements?.rentalFee ?? 0) > 0 && (
                  <span className="rounded-full border border-purple-300 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/40 px-3 py-1 text-purple-800 dark:text-purple-300 font-semibold liquid-pill">
                    💳 Cuota de recuperación: ${Number(policies.requirements.rentalFee).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* FORMULARIO BLINDADO CON ESTADO DE CARGA Y FEEDBACK VISUAL */}
          <ResidentBookingForm
            amenityId={params.id}
            amenityName={amenity.name}
            rules={rules}
            dateOptionsInput={dateOptionsInput}
            canHostCommunityEvents={canHostCommunityEvents}
            blocked={blocked}
            reservationMode={policies.reservationMode ?? 'INSTANT_FCFS'}
          />
        </section>
      </div>
    </main>
  );
}
