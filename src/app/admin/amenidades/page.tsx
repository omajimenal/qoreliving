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
        <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold">
          Aprobada
        </Badge>
      );
    case 'PENDING_APPROVAL':
    case 'PENDING':
      return (
        <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700 text-xs font-semibold">
          Pendiente
        </Badge>
      );
    case 'REJECTED':
      return (
        <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold">
          Rechazada
        </Badge>
      );
    case 'CANCELLED':
      return (
        <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-600 text-xs font-semibold">
          Cancelada
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold">
          {status}
        </Badge>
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

    const result = await updateAmenityRules(
      String(formData.get('amenityId')),
      rules,
      Number(formData.get('capacity')),
      formData.get('requiresApproval') === 'on',
      policies
    );
    if (!result.ok) throw new Error(result.message);
    revalidatePath('/admin/amenidades');
    revalidatePath('/residente/amenidades');
  }

  async function decideBooking(formData: FormData) {
    'use server';
    const result = await reviewBooking(
      String(formData.get('bookingId')),
      String(formData.get('decision')) === 'APPROVE' ? 'APPROVE' : 'REJECT'
    );
    if (!result.ok) throw new Error(result.message);
    revalidatePath('/admin/amenidades');
    revalidatePath('/residente/amenidades');
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 pb-12">
      {/* HEADER CON BOTÓN NUEVA RESERVACIÓN */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">
            QoreLiving · Amenidades
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
            Agenda y Reservaciones
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Supervisa el uso en vivo de Casa Club, Asadores y Alberca para la privada activa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/amenidades/escaner"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs sm:text-sm font-semibold text-blue-700 shadow-xs hover:bg-blue-100 transition active:scale-[0.99]"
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

      {/* CONTADORES: GRID 2x2 EN MÓVIL, 4 COLS EN DESKTOP */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 mb-4">
        {/* TOTAL HISTORIAL */}
        <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Total Historial</p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <Calendar size={15} />
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-1">{allBookings.length}</p>
            <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Registros totales</p>
          </div>
        </div>

        {/* RESERVAS ACTIVAS */}
        <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Reservas activas</p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 size={15} />
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-emerald-700 mt-1">{confirmedBookings.length}</p>
            <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Confirmadas en agenda</p>
          </div>
        </div>

        {/* PENDIENTES */}
        <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Pendientes</p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Clock size={15} />
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-amber-700 mt-1">{pending.length}</p>
            <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Por autorizar o validar</p>
          </div>
        </div>

        {/* CANCELADAS */}
        <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Canceladas</p>
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <XCircle size={15} />
            </span>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-rose-700 mt-1">{cancelledCount}</p>
            <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Rechazadas o canceladas</p>
          </div>
        </div>
      </div>

      {/* NAVEGACIÓN LIMPIA DE PESTAÑAS (SIN CAJAS NI CONTENEDORES DE TABLA) */}
      <Tabs defaultValue="calendario" className="space-y-6">
        <div className="border-b border-slate-200/90 w-full">
          <TabsList variant="line" className="overflow-x-auto no-scrollbar gap-2 sm:gap-8 pb-px">
            <TabsTrigger
              value="calendario"
              className="min-h-[44px] shrink-0 gap-2 px-2 text-xs sm:text-sm font-semibold text-slate-500 hover:text-slate-900"
            >
              <Calendar size={16} />
              <span className="sm:hidden">Calendario</span>
              <span className="hidden sm:inline">Calendario de Reservas</span>
            </TabsTrigger>

            <TabsTrigger
              value="historial"
              className="min-h-[44px] shrink-0 gap-2 px-2 text-xs sm:text-sm font-semibold text-slate-500 hover:text-slate-900"
            >
              <History size={16} />
              <span className="sm:hidden">Solicitudes</span>
              <span className="hidden sm:inline">Historial y Solicitudes</span>
              {pending.length > 0 && (
                <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                  {pending.length}
                  <span className="hidden sm:inline"> pendientes</span>
                </span>
              )}
            </TabsTrigger>

            <TabsTrigger
              value="configuracion"
              className="min-h-[44px] shrink-0 gap-2 px-2 text-xs sm:text-sm font-semibold text-slate-500 hover:text-slate-900"
            >
              <Settings2 size={16} />
              <span className="sm:hidden">Reglas</span>
              <span className="hidden sm:inline">Reglas y Aforos</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* TAB 1: CALENDARIO EN VIVO (SOLO EVENTOS CONFIRMED/APPROVED) */}
        <TabsContent value="calendario" className="space-y-4">
          <AmenitiesCalendar bookings={confirmedBookings} />
        </TabsContent>

        {/* TAB 2: HISTORIAL Y SOLICITUDES */}
        <TabsContent value="historial" className="space-y-8">
          {/* SECCIÓN 1: SOLICITUDES PENDIENTES */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Solicitudes Pendientes de Aprobación</h2>
                <p className="text-xs text-slate-500">
                  Apartados enviados por residentes que requieren validación administrativa.
                </p>
              </div>
              {pending.length > 0 && (
                <Badge variant="outline" className="border-amber-200 bg-amber-50 text-xs font-semibold text-amber-700">
                  {pending.length} por atender
                </Badge>
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {pending.map(({ booking, amenity, unit, resident }) => (
                <Card
                  key={booking.id}
                  className="overflow-hidden rounded-3xl border border-amber-200/90 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {amenity.name} · {unit.unitNumber}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 flex items-center gap-1.5">
                        <Clock size={13} className="text-slate-400" />
                        {booking.bookingDate} · {booking.startTime.slice(0, 5)} a {booking.endTime.slice(0, 5)} hrs
                      </p>
                      <p className="mt-1 text-xs text-slate-500 flex items-center gap-1.5">
                        <User size={13} className="text-slate-400" />
                        Solicitante: <span className="font-semibold text-slate-700">{resident.firstName} {resident.lastName}</span>
                      </p>
                    </div>

                    <Badge
                      variant="outline"
                      className="border-amber-200 bg-amber-50 text-[10px] font-semibold text-amber-700"
                    >
                      Por Aprobar
                    </Badge>
                  </div>

                  {booking.notes && (
                    <p className="mt-3 rounded-2xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-600 italic">
                      "{booking.notes}"
                    </p>
                  )}

                  <form action={decideBooking} className="mt-4 flex items-center gap-2 pt-3 border-t border-slate-100">
                    <input type="hidden" name="bookingId" value={booking.id} />
                    <Button
                      type="submit"
                      name="decision"
                      value="APPROVE"
                      className="min-h-[44px] flex-1 rounded-xl bg-emerald-600 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="mr-1.5 h-4 w-4" /> Aprobar
                    </Button>
                    <Button
                      type="submit"
                      name="decision"
                      value="REJECT"
                      variant="outline"
                      className="min-h-[44px] flex-1 rounded-xl border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <XCircle className="mr-1.5 h-4 w-4" /> Rechazar
                    </Button>
                  </form>
                </Card>
              ))}

              {pending.length === 0 && (
                <Card className="col-span-full rounded-3xl border-dashed border-slate-200 bg-white p-8 text-center">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500 mb-2" />
                  <p className="text-sm font-semibold text-slate-700">No hay solicitudes pendientes</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Todas las reservaciones han sido atendidas o autorizadas automáticamente.
                  </p>
                </Card>
              )}
            </div>
          </div>

          {/* SECCIÓN 2: HISTORIAL COMPLETO DE RESERVACIONES */}
          <div className="space-y-4 pt-4 border-t border-slate-200/80">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Historial de Reservaciones</h2>
              <p className="text-xs text-slate-500">
                Registro exhaustivo de reservaciones confirmadas, rechazadas, pendientes y canceladas.
              </p>
            </div>

            <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Fecha y Horario</th>
                      <th className="px-5 py-3.5">Amenidad</th>
                      <th className="px-5 py-3.5">Vivienda</th>
                      <th className="px-5 py-3.5">Solicitante</th>
                      <th className="px-5 py-3.5">Motivo / Notas</th>
                      <th className="px-5 py-3.5 text-center">Estatus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {allBookings.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/50 transition">
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <p className="font-bold text-slate-900">{b.bookingDate}</p>
                          <p className="text-[11px] text-slate-500">
                            {b.startTime} - {b.endTime} hrs
                          </p>
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap font-semibold text-slate-800">
                          {b.amenityName}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap font-medium text-slate-700">
                          {b.unitNumber}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap text-slate-700">
                          {b.residentName}
                        </td>
                        <td className="px-5 py-3.5 max-w-xs truncate text-slate-500 italic">
                          {b.notes || '—'}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap text-center">
                          {getStatusBadge(b.status)}
                        </td>
                      </tr>
                    ))}

                    {allBookings.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-5 py-8 text-center text-slate-400 italic">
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
              <Card key={amenity.id} className="rounded-3xl border-slate-200/80 bg-white p-6 shadow-sm">
                <form action={saveRules} className="space-y-4">
                  <input type="hidden" name="amenityId" value={amenity.id} />
                  <input type="hidden" name="description" value={amenity.description ?? ''} />

                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-lg font-bold text-slate-900">{amenity.name}</h3>
                    <Badge variant="outline" className="border-slate-200 text-xs text-slate-500">
                      Capacidad: {amenity.capacity} personas
                    </Badge>
                  </div>

                  <div className="grid gap-4 md:grid-cols-4">
                    <label className="text-xs font-semibold text-slate-700 md:col-span-2">
                      Ventana de apertura
                      <select
                        name="windowMode"
                        defaultValue={amenity.rulesConfig?.window_mode ?? 'OPEN_ALWAYS'}
                        className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-500"
                      >
                        <option value="OPEN_ALWAYS">Abierto todo el año</option>
                        <option value="SPECIFIC_DAY_PRIOR_MONTH">Día N del mes previo</option>
                        <option value="ROLLING_DAYS">Días de anticipación fija</option>
                      </select>
                    </label>

                    <label className="text-xs font-semibold text-slate-700">
                      Aforo máximo
                      <input
                        type="number"
                        min="1"
                        name="capacity"
                        defaultValue={amenity.capacity}
                        className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-500"
                      />
                    </label>

                    <label className="text-xs font-semibold text-slate-700">
                      Máx. reservas activas
                      <input
                        type="number"
                        min="1"
                        name="maxActiveBookings"
                        defaultValue={amenity.rulesConfig?.max_active_bookings ?? 1}
                        className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-500"
                      />
                    </label>

                    <label className="text-xs font-semibold text-slate-700">
                      Hora apertura
                      <input
                        type="time"
                        name="openTime"
                        defaultValue={amenity.rulesConfig?.open_time ?? '09:00'}
                        className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-500"
                      />
                    </label>

                    <label className="text-xs font-semibold text-slate-700">
                      Hora cierre
                      <input
                        type="time"
                        name="closeTime"
                        defaultValue={amenity.rulesConfig?.close_time ?? '21:00'}
                        className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-500"
                      />
                    </label>

                    <div className="flex items-center gap-4 pt-6 md:col-span-2">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          name="requiresApproval"
                          defaultChecked={amenity.requiresApproval}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600"
                        />
                        <span>Requiere aprobación del comité</span>
                      </label>

                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          name="isFullDay"
                          defaultChecked={amenity.rulesConfig?.is_full_day ?? false}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600"
                        />
                        <span>Reserva por día completo</span>
                      </label>
                    </div>
                  </div>

                  <div className="pt-2">
                    <p className="text-xs font-semibold text-slate-700 mb-2">Días disponibles en la semana</p>
                    <div className="flex flex-wrap gap-2">
                      {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((day, idx) => (
                        <label
                          key={day}
                          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-100"
                        >
                          <input
                            type="checkbox"
                            name="availableDays"
                            value={idx + 1}
                            defaultChecked={availableDays.includes(idx + 1)}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                          />
                          <span>{day}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* MOTOR DE POLÍTICAS DE RESERVA Y ASIGNACIÓN EQUITATIVA */}
                  <div className="rounded-2xl border border-blue-100 bg-gradient-to-b from-blue-50/40 to-white p-5 space-y-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                        <Scale className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">Políticas de Convocatoria y Asignación Equitativa</h4>
                        <p className="text-xs text-slate-500">Reglas dinámicas para evitar acaparamiento y asegurar disponibilidad justa.</p>
                      </div>
                    </div>

                    {/* 1. Modo de Operación y Convocatoria Programada */}
                    <div className="rounded-xl border border-slate-200/70 bg-white p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                          <input
                            type="checkbox"
                            name="policyWindowEnabled"
                            defaultChecked={policies.bookingWindow?.enabled ?? true}
                            className="h-4 w-4 rounded border-slate-300 text-blue-600"
                          />
                          <span>Activar Convocatoria Programada (Booking Window)</span>
                        </label>
                        <Badge variant="outline" className="border-blue-200 bg-blue-50 text-[10px] text-blue-700 font-semibold">
                          {policies.bookingWindow?.enabled ? 'Convocatoria Activa' : 'Sin Convocatoria'}
                        </Badge>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-1">
                        <label className="text-xs font-semibold text-slate-700">
                          Modo de operación (reservationMode)
                          <select
                            name="policyReservationMode"
                            defaultValue={policies.reservationMode ?? 'INSTANT_FCFS'}
                            className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500"
                          >
                            <option value="ADMIN_ONLY">ADMIN_ONLY · Solo Administración</option>
                            <option value="WEIGHTED_LOTTERY">WEIGHTED_LOTTERY · Sorteo Equitativo (20-22)</option>
                            <option value="INSTANT_FCFS">INSTANT_FCFS · Apartado en Vivo (Día 20)</option>
                          </select>
                        </label>

                        <label className="text-xs font-semibold text-slate-700">
                          Mes objetivo de reserva
                          <select
                            name="policyTargetMonth"
                            defaultValue={policies.bookingWindow?.targetMonth ?? 'NEXT_MONTH'}
                            className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-blue-500"
                          >
                            <option value="NEXT_MONTH">Mes siguiente (Abre en mes anterior)</option>
                            <option value="CURRENT_MONTH">Mes en curso (Abre en mes activo)</option>
                          </select>
                        </label>

                        <label className="text-xs font-semibold text-slate-700">
                          Día de apertura del mes (openingDay)
                          <input
                            type="number"
                            min="1"
                            max="31"
                            name="policyOpenDayOfMonth"
                            defaultValue={policies.bookingWindow?.openDayOfMonth ?? 20}
                            className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-blue-500"
                          />
                        </label>

                        <label className="text-xs font-semibold text-slate-700">
                          Hora de apertura
                          <input
                            type="time"
                            name="policyOpenTime"
                            defaultValue={policies.bookingWindow?.openTime ?? '09:00'}
                            className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-blue-500"
                          />
                        </label>
                      </div>
                    </div>

                    {/* 2. Asignación Equitativa (Fair Usage) */}
                    <div className="rounded-xl border border-slate-200/70 bg-white p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        <h5 className="text-xs font-bold text-slate-800">Límites de Uso Justo (Fair Usage)</h5>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <label className="text-xs font-semibold text-slate-700">
                          Máx. eventos / mes por casa
                          <input
                            type="number"
                            min="1"
                            placeholder="Ilimitado"
                            name="policyMaxPerMonth"
                            defaultValue={policies.fairUsage?.maxPerMonth ?? ''}
                            className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-blue-500"
                          />
                        </label>

                        <label className="text-xs font-semibold text-slate-700">
                          Máx. eventos / año por casa
                          <input
                            type="number"
                            min="1"
                            placeholder="Ilimitado"
                            name="policyMaxPerYear"
                            defaultValue={policies.fairUsage?.maxPerYear ?? ''}
                            className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-blue-500"
                          />
                        </label>

                        <label className="text-xs font-semibold text-slate-700">
                          Meses de espera (Cooldown)
                          <input
                            type="number"
                            min="0"
                            placeholder="Sin espera"
                            name="policyCooldownMonths"
                            defaultValue={policies.fairUsage?.cooldownMonths ?? ''}
                            className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-blue-500"
                          />
                        </label>
                      </div>
                    </div>

                    {/* 3. Requisitos y Cuotas */}
                    <div className="rounded-xl border border-slate-200/70 bg-white p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <Coins className="h-4 w-4 text-amber-600" />
                        <h5 className="text-xs font-bold text-slate-800">Requisitos Financieros y Depósitos</h5>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="flex flex-col justify-center">
                          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              name="policyRequireSolvency"
                              defaultChecked={policies.requirements?.requireSolvency ?? true}
                              className="h-4 w-4 rounded border-slate-300 text-blue-600"
                            />
                            <span>Exigir solvencia (sin adeudos)</span>
                          </label>
                        </div>

                        <div className="flex flex-col justify-center">
                          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              name="policyDepositRequired"
                              defaultChecked={policies.requirements?.depositRequired ?? false}
                              className="h-4 w-4 rounded border-slate-300 text-blue-600"
                            />
                            <span>Requiere depósito en garantía</span>
                          </label>
                        </div>

                        <label className="text-xs font-semibold text-slate-700">
                          Monto depósito ($)
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            name="policyDepositAmount"
                            defaultValue={policies.requirements?.depositAmount ?? 0}
                            className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-blue-500"
                          />
                        </label>

                        <label className="text-xs font-semibold text-slate-700">
                          Cuota de renta ($)
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            name="policyRentalFee"
                            defaultValue={policies.requirements?.rentalFee ?? 0}
                            className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-blue-500"
                          />
                        </label>
                      </div>

                      <div className="pt-1">
                        <label className="text-xs font-semibold text-slate-700">
                          Tiempo de gracia para confirmar (minutos)
                          <input
                            type="number"
                            min="1"
                            max="60"
                            name="policyHoldDurationMinutes"
                            defaultValue={policies.holdDurationMinutes ?? 5}
                            className="mt-1 flex min-h-[44px] max-w-xs rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-blue-500"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex justify-end">
                    <Button
                      type="submit"
                      className="min-h-[44px] rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white shadow-xs hover:bg-slate-800"
                    >
                      Guardar Reglas y Políticas de {amenity.name}
                    </Button>
                  </div>
                </form>
              </Card>
            );
          })}
        </TabsContent>
      </Tabs>
    </main>
  );
}
