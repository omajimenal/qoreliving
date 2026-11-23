 import { revalidatePath } from 'next/cache';
import Link from 'next/link';
import { Calendar, CheckCircle2, Clock, Coins, History, Home, QrCode, Scale, Settings2, ShieldCheck, Sparkles, Timer, User, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  getAmenitiesForCluster,
  getPendingBookings,
  getAllClusterBookings,
  getConfirmedClusterBookings,
  reviewBooking,
  updateAmenityRules,
} from '@/modules/amenities/actions';
import { getClusterUnitsWithResidents } from '@/modules/residents/actions';
import { AmenitiesCalendar } from '@/modules/amenities/amenities-calendar';
import { AdminBookingModal } from '@/modules/amenities/admin-booking-modal';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { defaultBookingPolicies, type AmenityRulesConfig, type BookingPolicies } from '@/shared/types/core';

export const dynamic = 'force-dynamic';

function getAvailableDays(amenity: { rulesConfig?: AmenityRulesConfig | null }): number[] {
  const config = amenity.rulesConfig as Partial<AmenityRulesConfig> | null | undefined;
  return Array.isArray(config?.available_days) ? config.available_days : [1, 2, 3, 4, 5, 6, 7];
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'CONFIRMED':
    case 'APPROVED':
      return (
        <span className="liquid-pill px-2.5 py-0.5 text-xs font-extrabold border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
          Aprobada
        </span>
      );
    case 'PENDING_APPROVAL':
    case 'PENDING':
      return (
        <span className="liquid-pill px-2.5 py-0.5 text-xs font-extrabold border-amber-500/30 bg-amber-500/15 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
          Pendiente
        </span>
      );
    case 'REJECTED':
      return (
        <span className="liquid-pill px-2.5 py-0.5 text-xs font-extrabold border-rose-500/30 bg-rose-500/15 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          Rechazada
        </span>
      );
    case 'CANCELLED':
      return (
        <span className="liquid-pill px-2.5 py-0.5 text-xs font-extrabold border-slate-300/60 bg-slate-200/60 text-slate-700 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-300">
          Cancelada
        </span>
      );
    default:
      return (
        <span className="liquid-pill px-2.5 py-0.5 text-xs font-extrabold border-blue-500/30 bg-blue-500/15 text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
          {status}
        </span>
      );
  }
}

export default async function AdminAmenitiesPage() {
  const context = await requireFinanceAdminContext(true);

  let amenities: Awaited<ReturnType<typeof getAmenitiesForCluster>> = [];
  let pending: Awaited<ReturnType<typeof getPendingBookings>> = [];
  let allBookings: Awaited<ReturnType<typeof getAllClusterBookings>> = [];
  let confirmedBookings: Awaited<ReturnType<typeof getConfirmedClusterBookings>> = [];
  let clusterUnits: Awaited<ReturnType<typeof getClusterUnitsWithResidents>> = [];

  try {
    const results = await Promise.all([
      getAmenitiesForCluster(context.clusterId, true),
      getPendingBookings(true),
      getAllClusterBookings(context.clusterId, true),
      getConfirmedClusterBookings(context.clusterId, true),
      getClusterUnitsWithResidents(context.clusterId),
    ]);
    amenities = results[0];
    pending = results[1];
    allBookings = results[2];
    confirmedBookings = results[3];
    clusterUnits = results[4];
  } catch (err) {
    console.warn('Advertencia al cargar amenidades en admin:', err);
  }

  const cancelledCount = allBookings.filter(
    (b) => b.status === 'CANCELLED' || b.status === 'REJECTED'
  ).length;

  async function saveRules(formData: FormData) {
    'use server';
    const mode = String(formData.get('windowMode')) as AmenityRulesConfig['window_mode'];
    const isFullDay = formData.get('isFullDay') === 'on';
    const rules: AmenityRulesConfig = {
      booking_mode: isFullDay ? 'day' : 'slot',
      window_mode: mode,
      available_days: formData.getAll('availableDays').map(Number),
      max_active_bookings: Number(formData.get('maxActiveBookings')),
      is_full_day: isFullDay,
      open_day_of_prior_month: formData.get('openDay') ? Number(formData.get('openDay')) : undefined,
      rolling_days_advance: formData.get('rollingDays') ? Number(formData.get('rollingDays')) : undefined,
      open_time: String(formData.get('openTime') ?? '') || undefined,
      close_time: String(formData.get('closeTime') ?? '') || undefined,
      description: String(formData.get('description') ?? '') || undefined,
    };

    const windowEnabled = formData.get('policyWindowEnabled') === 'on';
    const maxPerMonthRaw = formData.get('policyMaxPerMonth');
    const maxPerYearRaw = formData.get('policyMaxPerYear');
    const cooldownMonthsRaw = formData.get('policyCooldownMonths');
    const reservationModeRaw = String(formData.get('policyReservationMode') ?? 'INSTANT_FCFS');
    const reservationMode: BookingPolicies['reservationMode'] =
      reservationModeRaw === 'ADMIN_ONLY' ||
      reservationModeRaw === 'WEIGHTED_LOTTERY' ||
      reservationModeRaw === 'INSTANT_FCFS'
        ? reservationModeRaw
        : 'INSTANT_FCFS';

    const policies: BookingPolicies = {
      reservationMode,
      bookingWindow: {
        enabled: windowEnabled,
        openDayOfMonth: Number(formData.get('policyOpenDayOfMonth') ?? 20) || 20,
        openTime: String(formData.get('policyOpenTime') ?? '09:00') || '09:00',
        targetMonth: (String(formData.get('policyTargetMonth') ?? 'NEXT_MONTH')) as 'NEXT_MONTH' | 'CURRENT_MONTH',
      },
      fairUsage: {
        maxPerMonth: maxPerMonthRaw && String(maxPerMonthRaw).trim() !== '' ? Number(maxPerMonthRaw) : null,
        maxPerYear: maxPerYearRaw && String(maxPerYearRaw).trim() !== '' ? Number(maxPerYearRaw) : null,
        cooldownMonths: cooldownMonthsRaw && String(cooldownMonthsRaw).trim() !== '' ? Number(cooldownMonthsRaw) : null,
      },
      requirements: {
        requireSolvency: formData.get('policyRequireSolvency') === 'on',
        depositRequired: formData.get('policyDepositRequired') === 'on',
        depositAmount: Number(formData.get('policyDepositAmount') ?? 0) || 0,
        rentalFee: Number(formData.get('policyRentalFee') ?? 0) || 0,
      },
      holdDurationMinutes: Number(formData.get('policyHoldDurationMinutes') ?? 5) || 5,
    };

    try {
      const result = await updateAmenityRules(
        String(formData.get('amenityId')),
        rules,
        Number(formData.get('capacity')),
        formData.get('requiresApproval') === 'on',
        policies
      );
      if (!result.ok) {
        console.warn('Advertencia al guardar reglas:', result.message);
      }
    } catch (err) {
      console.error('Error al guardar reglas de amenidad:', err);
    }
    revalidatePath('/admin/amenidades');
    revalidatePath('/residente/amenidades');
  }

  async function decideBooking(formData: FormData) {
    'use server';
    try {
      const result = await reviewBooking(
        String(formData.get('bookingId')),
        String(formData.get('decision')) === 'APPROVE' ? 'APPROVE' : 'REJECT'
      );
      if (!result.ok) {
        console.warn('Advertencia al decidir reserva:', result.message);
      }
    } catch (err) {
      console.error('Error al decidir reserva:', err);
    }
    revalidatePath('/admin/amenidades');
    revalidatePath('/residente/amenidades');
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 pb-16">
      {/* =========================================================================
          HEADER CON BOTÓN ESCÁNER QR
         ========================================================================= */}
      <header className="liquid-glass-elevated rounded-[2.25rem] p-6 sm:p-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between shadow-sm">
        <div>
          <span className="liquid-pill px-3 py-1 text-[11px] font-bold text-blue-800 dark:text-blue-300 bg-blue-500/15 dark:bg-blue-500/20 border-blue-500/30">
            QoreLiving · Amenidades
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            Agenda y Reservaciones
          </h1>
          <p className="mt-1 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
            Supervisa el uso en vivo de Casa Club, Asadores y Alberca para la privada activa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/amenidades/escaner"
            className="liquid-pill inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-white/80 dark:bg-slate-800/80 px-4.5 text-xs sm:text-sm font-extrabold text-blue-700 dark:text-blue-400 border-blue-200/80 dark:border-blue-500/30 shadow-2xs hover:bg-white dark:hover:bg-slate-800 transition-all active:scale-95"
          >
            <QrCode size={16} />
            <span>Escanear QR Casa Club</span>
          </Link>

          <AdminBookingModal
            amenities={amenities}
            units={clusterUnits.map((u) => ({
              unitId: u.unitId,
              unitNumber: u.unitNumber,
              residentName: `${u.firstName} ${u.lastName}`.trim(),
            }))}
          />
        </div>
      </header>

      {/* =========================================================================
          CONTADORES: GRID 2x2 EN MÓVIL, 4 COLS EN DESKTOP
         ========================================================================= */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-4">
        {/* TOTAL HISTORIAL */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between shadow-sm border border-white/70 dark:border-white/10">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">Total Historial</p>
            <span className="w-9 h-9 rounded-2xl bg-blue-500/15 dark:bg-blue-500/20 text-blue-700 dark:text-blue-400 border border-blue-500/25 dark:border-blue-500/30 flex items-center justify-center shrink-0 shadow-2xs">
              <Calendar size={17} />
            </span>
          </div>
          <div className="mt-2">
            <p className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900 dark:text-white">{allBookings.length}</p>
            <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Registros totales</p>
          </div>
        </div>

        {/* RESERVAS ACTIVAS */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between shadow-sm border border-white/70 dark:border-white/10">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">Reservas activas</p>
            <span className="w-9 h-9 rounded-2xl bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 dark:border-emerald-500/30 flex items-center justify-center shrink-0 shadow-2xs">
              <CheckCircle2 size={17} />
            </span>
          </div>
          <div className="mt-2">
            <p className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-emerald-700 dark:text-emerald-400">{confirmedBookings.length}</p>
            <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Confirmadas en agenda</p>
          </div>
        </div>

        {/* PENDIENTES */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between shadow-sm border border-white/70 dark:border-white/10">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">Pendientes</p>
            <span className="w-9 h-9 rounded-2xl bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/25 dark:border-amber-500/30 flex items-center justify-center shrink-0 shadow-2xs">
              <Clock size={17} />
            </span>
          </div>
          <div className="mt-2">
            <p className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-amber-700 dark:text-amber-400">{pending.length}</p>
            <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Por autorizar o validar</p>
          </div>
        </div>

        {/* CANCELADAS */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between shadow-sm border border-white/70 dark:border-white/10">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">Canceladas</p>
            <span className="w-9 h-9 rounded-2xl bg-rose-500/15 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/25 dark:border-rose-500/30 flex items-center justify-center shrink-0 shadow-2xs">
              <XCircle size={17} />
            </span>
          </div>
          <div className="mt-2">
            <p className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-rose-700 dark:text-rose-400">{cancelledCount}</p>
            <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Rechazadas o canceladas</p>
          </div>
        </div>
      </div>

      {/* =========================================================================
          NAVEGACIÓN LIMPIA DE PESTAÑAS (Segmented Control)
         ========================================================================= */}
      <Tabs defaultValue="calendario" className="space-y-6">
        <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-full bg-slate-200/70 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 backdrop-blur-xl w-full sm:w-auto">
          <TabsList className="bg-transparent gap-1.5 p-0 h-auto w-full sm:w-auto flex flex-wrap">
            <TabsTrigger
              value="calendario"
              className="min-h-[38px] rounded-full px-4 text-xs font-semibold data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-blue-600/20 text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 transition-all"
            >
              <Calendar size={15} className="mr-1.5" />
              <span>Calendario de Reservas</span>
            </TabsTrigger>

            <TabsTrigger
              value="historial"
              className="min-h-[38px] rounded-full px-4 text-xs font-semibold data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-blue-600/20 text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 transition-all"
            >
              <History size={15} className="mr-1.5" />
              <span>Historial y Solicitudes</span>
              {pending.length > 0 && (
                <span className="ml-1.5 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-white shadow-xs">
                  {pending.length}
                </span>
              )}
            </TabsTrigger>

            <TabsTrigger
              value="configuracion"
              className="min-h-[38px] rounded-full px-4 text-xs font-semibold data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-blue-600/20 text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 transition-all"
            >
              <Settings2 size={15} className="mr-1.5" />
              <span>Reglas y Aforos</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* TAB 1: CALENDARIO EN VIVO */}
        <TabsContent value="calendario" className="space-y-4">
          <AmenitiesCalendar bookings={confirmedBookings} />
        </TabsContent>

        {/* TAB 2: HISTORIAL Y SOLICITUDES */}
        <TabsContent value="historial" className="space-y-8">
          {/* SECCIÓN 1: SOLICITUDES PENDIENTES */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">Solicitudes Pendientes de Aprobación</h2>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Apartados enviados por residentes que requieren validación administrativa.
                </p>
              </div>
              {pending.length > 0 && (
                <span className="liquid-pill px-3 py-1 text-xs font-extrabold text-amber-800 dark:text-amber-300 bg-amber-500/15 dark:bg-amber-500/20 border-amber-500/30">
                  {pending.length} por atender
                </span>
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {pending.map(({ booking, amenity, unit, resident }) => (
                <div
                  key={booking.id}
                  className="liquid-glass-elevated rounded-[2rem] p-5.5 border border-amber-300/80 dark:border-amber-500/30 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-black text-slate-900 dark:text-white">
                        {amenity.name} · {unit.unitNumber}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                        <Clock size={13} className="text-slate-400" />
                        {booking.bookingDate} · {booking.startTime.slice(0, 5)} a {booking.endTime.slice(0, 5)} hrs
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                        <User size={13} className="text-slate-400" />
                        Solicitante: <span className="font-extrabold text-slate-800 dark:text-slate-200">{resident.firstName} {resident.lastName}</span>
                      </p>
                    </div>

                    <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-black border-amber-500/30 bg-amber-500/15 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/20 dark:text-amber-300">
                      Por Aprobar
                    </span>
                  </div>

                  {booking.notes && (
                    <p className="mt-3 rounded-2xl border border-white/60 dark:border-white/10 liquid-glass-subtle p-3 text-xs text-slate-700 dark:text-slate-300 italic">
                      &ldquo;{booking.notes}&rdquo;
                    </p>
                  )}

                  <form action={decideBooking} className="mt-4 flex items-center gap-2 pt-3 border-t border-slate-200/50 dark:border-white/10">
                    <input type="hidden" name="bookingId" value={booking.id} />
                    <Button
                      type="submit"
                      name="decision"
                      value="APPROVE"
                      className="min-h-[46px] flex-1 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 text-xs font-black text-white shadow-sm hover:from-emerald-700 hover:to-teal-800 active:scale-95 transition-all"
                    >
                      <CheckCircle2 className="mr-1.5 h-4 w-4" /> Aprobar
                    </Button>
                    <Button
                      type="submit"
                      name="decision"
                      value="REJECT"
                      variant="outline"
                      className="min-h-[46px] flex-1 rounded-2xl border-rose-300/80 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10 text-xs font-black text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 hover:text-rose-800 dark:hover:text-rose-200 active:scale-95 transition-all"
                    >
                      <XCircle className="mr-1.5 h-4 w-4" /> Rechazar
                    </Button>
                  </form>
                </div>
              ))}

              {pending.length === 0 && (
                <div className="col-span-full liquid-glass rounded-[2rem] border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500 mb-2" />
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">No hay solicitudes pendientes</p>
                  <p className="mt-1 text-xs text-slate-400 dark:text-slate-500 font-medium">
                    Todas las reservaciones han sido atendidas o autorizadas automáticamente.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* SECCIÓN 2: HISTORIAL COMPLETO DE RESERVACIONES */}
          <div className="space-y-4 pt-4 border-t border-slate-200/80 dark:border-white/10">
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">Historial de Reservaciones</h2>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Registro exhaustivo de reservaciones confirmadas, rechazadas, pendientes y canceladas.
              </p>
            </div>

            <div className="liquid-glass rounded-[2.25rem] overflow-hidden border border-white/70 dark:border-white/10 shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200/60 dark:border-white/10 bg-white/40 dark:bg-slate-800/40 text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3.5">Fecha y Horario</th>
                      <th className="px-5 py-3.5">Amenidad</th>
                      <th className="px-5 py-3.5">Vivienda</th>
                      <th className="px-5 py-3.5">Solicitante</th>
                      <th className="px-5 py-3.5">Motivo / Notas</th>
                      <th className="px-5 py-3.5 text-center">Estatus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100/80 dark:divide-white/5">
                    {allBookings.map((b) => (
                      <tr key={b.id} className="hover:bg-white/60 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <p className="font-black text-slate-900 dark:text-white">{b.bookingDate}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                            {b.startTime} - {b.endTime} hrs
                          </p>
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap font-black text-slate-800 dark:text-slate-200">
                          {b.amenityName}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap font-bold text-slate-700 dark:text-slate-300">
                          {b.unitNumber}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap text-slate-700 dark:text-slate-300 font-medium">
                          {b.residentName}
                        </td>
                        <td className="px-5 py-3.5 max-w-xs truncate text-slate-500 dark:text-slate-400 italic">
                          {b.notes || '—'}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap text-center">
                          {getStatusBadge(b.status)}
                        </td>
                      </tr>
                    ))}

                    {allBookings.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-5 py-8 text-center text-slate-400 dark:text-slate-500 italic font-medium">
                          No hay reservaciones registradas en el historial.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* TAB 3: CONFIGURACIÓN DE REGLAS Y AFOROS */}
        <TabsContent value="configuracion" className="space-y-5">
          {amenities.map((amenity) => {
            const availableDays = getAvailableDays(amenity);
            const policies = (amenity.bookingPolicies as BookingPolicies | null) ?? defaultBookingPolicies;
            return (
              <div key={amenity.id} className="liquid-glass rounded-[2.25rem] p-6 sm:p-7 shadow-sm border border-white/70 dark:border-white/10">
                <form action={saveRules} className="space-y-5">
                  <input type="hidden" name="amenityId" value={amenity.id} />
                  <input type="hidden" name="description" value={amenity.description ?? ''} />

                  <div className="flex items-center justify-between border-b border-slate-200/50 dark:border-white/10 pb-3.5">
                    <h3 className="text-lg font-black text-slate-900 dark:text-white">{amenity.name}</h3>
                    <span className="liquid-pill px-3 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-800/70 border-slate-200 dark:border-white/10">
                      Capacidad: {amenity.capacity} personas
                    </span>
                  </div>

                  <div className="grid gap-4 md:grid-cols-4">
                    <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 md:col-span-2">
                      Ventana de apertura
                      <select
                        name="windowMode"
                        defaultValue={amenity.rulesConfig?.window_mode ?? 'OPEN_ALWAYS'}
                        className="liquid-input mt-1.5 flex min-h-[44px] w-full rounded-2xl px-3 text-sm font-semibold text-slate-800 dark:text-white"
                      >
                        <option value="OPEN_ALWAYS">Abierto todo el año</option>
                        <option value="SPECIFIC_DAY_PRIOR_MONTH">Día N del mes previo</option>
                        <option value="ROLLING_DAYS">Días de anticipación fija</option>
                      </select>
                    </label>

                    <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Aforo máximo
                      <input
                        type="number"
                        min="1"
                        name="capacity"
                        defaultValue={amenity.capacity}
                        className="liquid-input mt-1.5 flex min-h-[44px] w-full rounded-2xl px-3 text-sm font-semibold text-slate-800 dark:text-white"
                      />
                    </label>

                    <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Máx. reservas activas
                      <input
                        type="number"
                        min="1"
                        name="maxActiveBookings"
                        defaultValue={amenity.rulesConfig?.max_active_bookings ?? 1}
                        className="liquid-input mt-1.5 flex min-h-[44px] w-full rounded-2xl px-3 text-sm font-semibold text-slate-800 dark:text-white"
                      />
                    </label>

                    <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Hora apertura
                      <input
                        type="time"
                        name="openTime"
                        defaultValue={amenity.rulesConfig?.open_time ?? '09:00'}
                        className="liquid-input mt-1.5 flex min-h-[44px] w-full rounded-2xl px-3 text-sm font-semibold text-slate-800 dark:text-white"
                      />
                    </label>

                    <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      Hora cierre
                      <input
                        type="time"
                        name="closeTime"
                        defaultValue={amenity.rulesConfig?.close_time ?? '21:00'}
                        className="liquid-input mt-1.5 flex min-h-[44px] w-full rounded-2xl px-3 text-sm font-semibold text-slate-800 dark:text-white"
                      />
                    </label>

                    <div className="flex items-center gap-4 pt-4 md:col-span-2">
                      <label className="flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          name="requiresApproval"
                          defaultChecked={amenity.requiresApproval}
                          className="h-4 w-4 rounded-md border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span>Requiere aprobación del comité</span>
                      </label>

                      <label className="flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          name="isFullDay"
                          defaultChecked={amenity.rulesConfig?.is_full_day ?? false}
                          className="h-4 w-4 rounded-md border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span>Reserva por día completo</span>
                      </label>
                    </div>
                  </div>

                  <div className="pt-2">
                    <p className="text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Días disponibles en la semana</p>
                    <div className="flex flex-wrap gap-2">
                      {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((day, idx) => (
                        <label
                          key={day}
                          className="liquid-pill flex min-h-[42px] items-center gap-2 rounded-xl bg-white/70 dark:bg-slate-800/70 px-3.5 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer hover:bg-white dark:hover:bg-slate-800 transition-all shadow-2xs"
                        >
                          <input
                            type="checkbox"
                            name="availableDays"
                            value={idx + 1}
                            defaultChecked={availableDays.includes(idx + 1)}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span>{day}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* MOTOR DE POLÍTICAS DE RESERVA Y ASIGNACIÓN EQUITATIVA */}
                  <div className="liquid-glass-subtle rounded-2xl border border-white/60 dark:border-white/10 p-5 space-y-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                        <Scale className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-slate-900 dark:text-white">Políticas de Convocatoria y Asignación Equitativa</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Reglas dinámicas para evitar acaparamiento y asegurar disponibilidad justa.</p>
                      </div>
                    </div>

                    {/* 1. Modo de Operación y Convocatoria Programada */}
                    <div className="rounded-2xl border border-white/60 dark:border-white/10 bg-white/60 dark:bg-slate-800/50 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="flex items-center gap-2 text-xs font-black text-slate-800 dark:text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            name="policyWindowEnabled"
                            defaultChecked={policies.bookingWindow?.enabled ?? true}
                            className="h-4 w-4 rounded-md border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span>Activar Convocatoria Programada (Booking Window)</span>
                        </label>
                        <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-black border-blue-500/30 bg-blue-500/15 text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/20 dark:text-blue-300">
                          {policies.bookingWindow?.enabled ? 'Convocatoria Activa' : 'Sin Convocatoria'}
                        </span>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-1">
                        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          Modo de operación
                          <select
                            name="policyReservationMode"
                            defaultValue={policies.reservationMode ?? 'INSTANT_FCFS'}
                            className="liquid-input mt-1 flex min-h-[44px] w-full rounded-xl px-3 text-xs font-bold text-slate-800 dark:text-white"
                          >
                            <option value="ADMIN_ONLY">ADMIN_ONLY · Solo Administración</option>
                            <option value="WEIGHTED_LOTTERY">WEIGHTED_LOTTERY · Sorteo Equitativo (20-22)</option>
                            <option value="INSTANT_FCFS">INSTANT_FCFS · Apartado en Vivo (Día 20)</option>
                          </select>
                        </label>

                        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          Mes objetivo de reserva
                          <select
                            name="policyTargetMonth"
                            defaultValue={policies.bookingWindow?.targetMonth ?? 'NEXT_MONTH'}
                            className="liquid-input mt-1 flex min-h-[44px] w-full rounded-xl px-3 text-xs font-bold text-slate-800 dark:text-white"
                          >
                            <option value="NEXT_MONTH">Mes siguiente (Abre en mes anterior)</option>
                            <option value="CURRENT_MONTH">Mes en curso (Abre en mes activo)</option>
                          </select>
                        </label>

                        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          Día de apertura del mes
                          <input
                            type="number"
                            min="1"
                            max="31"
                            name="policyOpenDayOfMonth"
                            defaultValue={policies.bookingWindow?.openDayOfMonth ?? 20}
                            className="liquid-input mt-1 flex min-h-[44px] w-full rounded-xl px-3 text-xs font-bold text-slate-800 dark:text-white"
                          />
                        </label>

                        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          Hora de apertura
                          <input
                            type="time"
                            name="policyOpenTime"
                            defaultValue={policies.bookingWindow?.openTime ?? '09:00'}
                            className="liquid-input mt-1 flex min-h-[44px] w-full rounded-xl px-3 text-xs font-bold text-slate-800 dark:text-white"
                          />
                        </label>
                      </div>
                    </div>

                    {/* 2. Asignación Equitativa (Fair Usage) */}
                    <div className="rounded-2xl border border-white/60 dark:border-white/10 bg-white/60 dark:bg-slate-800/50 p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        <h5 className="text-xs font-black text-slate-800 dark:text-slate-200">Límites de Uso Justo (Fair Usage)</h5>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          Máx. eventos / mes por casa
                          <input
                            type="number"
                            min="1"
                            placeholder="Ilimitado"
                            name="policyMaxPerMonth"
                            defaultValue={policies.fairUsage?.maxPerMonth ?? ''}
                            className="liquid-input mt-1 flex min-h-[44px] w-full rounded-xl px-3 text-xs font-bold text-slate-800 dark:text-white"
                          />
                        </label>

                        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          Máx. eventos / año por casa
                          <input
                            type="number"
                            min="1"
                            placeholder="Ilimitado"
                            name="policyMaxPerYear"
                            defaultValue={policies.fairUsage?.maxPerYear ?? ''}
                            className="liquid-input mt-1 flex min-h-[44px] w-full rounded-xl px-3 text-xs font-bold text-slate-800 dark:text-white"
                          />
                        </label>

                        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          Meses de espera (Cooldown)
                          <input
                            type="number"
                            min="0"
                            placeholder="Sin espera"
                            name="policyCooldownMonths"
                            defaultValue={policies.fairUsage?.cooldownMonths ?? ''}
                            className="liquid-input mt-1 flex min-h-[44px] w-full rounded-xl px-3 text-xs font-bold text-slate-800 dark:text-white"
                          />
                        </label>
                      </div>
                    </div>

                    {/* 3. Requisitos y Cuotas */}
                    <div className="rounded-2xl border border-white/60 dark:border-white/10 bg-white/60 dark:bg-slate-800/50 p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <Coins className="h-4 w-4 text-amber-600" />
                        <h5 className="text-xs font-black text-slate-800 dark:text-slate-200">Requisitos Financieros y Depósitos</h5>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="flex flex-col justify-center">
                          <label className="flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              name="policyRequireSolvency"
                              defaultChecked={policies.requirements?.requireSolvency ?? true}
                              className="h-4 w-4 rounded-md border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span>Exigir solvencia (sin adeudos)</span>
                          </label>
                        </div>

                        <div className="flex flex-col justify-center">
                          <label className="flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              name="policyDepositRequired"
                              defaultChecked={policies.requirements?.depositRequired ?? false}
                              className="h-4 w-4 rounded-md border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span>Requiere depósito en garantía</span>
                          </label>
                        </div>

                        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          Monto depósito ($)
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            name="policyDepositAmount"
                            defaultValue={policies.requirements?.depositAmount ?? 0}
                            className="liquid-input mt-1 flex min-h-[44px] w-full rounded-xl px-3 text-xs font-bold text-slate-800 dark:text-white"
                          />
                        </label>

                        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          Cuota de renta ($)
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            name="policyRentalFee"
                            defaultValue={policies.requirements?.rentalFee ?? 0}
                            className="liquid-input mt-1 flex min-h-[44px] w-full rounded-xl px-3 text-xs font-bold text-slate-800 dark:text-white"
                          />
                        </label>
                      </div>

                      <div className="pt-1">
                        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          Tiempo de gracia para confirmar (minutos)
                          <input
                            type="number"
                            min="1"
                            max="60"
                            name="policyHoldDurationMinutes"
                            defaultValue={policies.holdDurationMinutes ?? 5}
                            className="liquid-input mt-1 flex min-h-[44px] max-w-xs rounded-xl px-3 text-xs font-bold text-slate-800 dark:text-white"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200/50 dark:border-white/10 flex justify-end">
                    <Button
                      type="submit"
                      className="min-h-[46px] rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 px-6 text-xs font-extrabold text-white shadow-sm hover:from-slate-800 hover:to-slate-700 active:scale-95 transition-all"
                    >
                      Guardar Reglas y Políticas de {amenity.name}
                    </Button>
                  </div>
                </form>
              </div>
            );
          })}
        </TabsContent>
      </Tabs>
    </main>
  );
}
