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
    <main className="min-h-screen bg-[#F4F6F9] p-4 text-slate-900 md:p-8">
      <div className="mx-auto max-w-4xl">
        <Link
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-900"
          href="/residente/amenidades"
        >
          <ArrowLeft size={16} />
          Volver a amenidades
        </Link>

        <section className="mt-4 rounded-3xl border border-slate-200/70 bg-white p-5 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)] md:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-700">
                {amenity.category}
              </p>
              <h1 className="mt-2 text-3xl font-bold text-slate-900">{amenity.name}</h1>
            </div>
            {amenity.requiresApproval && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
                Requiere aprobación
              </span>
            )}
          </div>

          <p className="mt-5 text-slate-500">
            {amenity.description ?? 'Disfruta este espacio de tu comunidad.'}
          </p>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-xl border border-slate-200/80 bg-white p-3 sm:p-4 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500">Aforo</p>
                <Users className="text-blue-700" size={16} />
              </div>
              <p className="mt-2 text-lg sm:text-xl font-bold text-slate-900">{rules.capacity} personas</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white p-3 sm:p-4 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500">Horario</p>
                <CalendarDays className="text-slate-600" size={16} />
              </div>
              <p className="mt-2 text-lg sm:text-xl font-bold text-slate-900">
                {rules.open_time ?? 'Todo el día'}
                {rules.close_time ? `–${rules.close_time}` : ''}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-xl border border-slate-200/80 bg-white p-3 sm:p-4 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500">Apertura</p>
                <Clock className="text-amber-600" size={16} />
              </div>
              <p className="mt-2 text-lg sm:text-xl font-bold text-slate-900">
                {rules.window_mode === 'OPEN_ALWAYS'
                  ? 'Todo el año'
                  : rules.window_mode === 'ROLLING_DAYS'
                  ? `${rules.rolling_days_advance ?? 0} días`
                  : `Día ${rules.open_day_of_prior_month ?? 1} previo`}
              </p>
            </div>
          </div>

          <div className="mt-7">
            <h2 className="font-semibold text-slate-900">Días disponibles</h2>
            <div className="mt-3 grid grid-cols-7 gap-2">
              {dayNames.map((day, index) => {
                const enabled = availableDays.includes(index + 1);
                return (
                  <div
                    className={`rounded-xl border p-2 text-center text-xs ${
                      enabled
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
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
            <div className="mt-7 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700">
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
            <div className="mt-6 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50/50 via-slate-50/50 to-white p-4 text-xs text-slate-700">
              <div className="flex items-center gap-2 font-bold text-slate-900 mb-2.5">
                <Scale className="h-4 w-4 text-blue-600" />
                <span>Políticas de Reserva y Uso Equitativo</span>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                {policies.bookingWindow?.enabled && (
                  <span className="rounded-lg border border-blue-200 bg-blue-50/90 px-2.5 py-1 text-blue-800 font-medium">
                    🗓️ Convocatoria: Abre el día {policies.bookingWindow.openDayOfMonth} a las {policies.bookingWindow.openTime} hrs ({policies.bookingWindow.targetMonth === 'NEXT_MONTH' ? 'mes anterior' : 'mes en curso'})
                  </span>
                )}
                {policies.fairUsage?.maxPerMonth !== null && policies.fairUsage?.maxPerMonth !== undefined && (
                  <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700 font-medium">
                    ⚖️ Máx. {policies.fairUsage.maxPerMonth} evento(s) al mes por casa
                  </span>
                )}
                {policies.fairUsage?.maxPerYear !== null && policies.fairUsage?.maxPerYear !== undefined && (
                  <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700 font-medium">
                    📅 Máx. {policies.fairUsage.maxPerYear} evento(s) al año
                  </span>
                )}
                {policies.fairUsage?.cooldownMonths !== null && policies.fairUsage?.cooldownMonths !== undefined && (
                  <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-800 font-medium">
                    ⏳ Enfriamiento: {policies.fairUsage.cooldownMonths} mes(es) entre reservaciones
                  </span>
                )}
                {policies.requirements?.depositRequired && (
                  <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-800 font-medium">
                    🛡️ Depósito en garantía: ${Number(policies.requirements.depositAmount).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </span>
                )}
                {Number(policies.requirements?.rentalFee ?? 0) > 0 && (
                  <span className="rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-purple-800 font-medium">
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
