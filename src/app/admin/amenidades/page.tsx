import { revalidatePath } from 'next/cache';
import { Calendar, CheckCircle2, Clock, Home, Settings2, Sparkles, User, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  getAmenitiesForCluster,
  getPendingBookings,
  getAllClusterBookings,
  reviewBooking,
  updateAmenityRules,
} from '@/modules/amenities/actions';
import { AmenitiesCalendar } from '@/modules/amenities/amenities-calendar';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import type { AmenityRulesConfig } from '@/shared/types/core';

export const dynamic = 'force-dynamic';

function getAvailableDays(amenity: { rulesConfig?: AmenityRulesConfig | null }): number[] {
  const config = amenity.rulesConfig as Partial<AmenityRulesConfig> | null | undefined;
  return Array.isArray(config?.available_days) ? config.available_days : [1, 2, 3, 4, 5, 6, 7];
}

export default async function AdminAmenitiesPage() {
  const context = await requireFinanceAdminContext(true);

  let amenities: Awaited<ReturnType<typeof getAmenitiesForCluster>> = [];
  let pending: Awaited<ReturnType<typeof getPendingBookings>> = [];
  let allBookings: Awaited<ReturnType<typeof getAllClusterBookings>> = [];

  try {
    [amenities, pending, allBookings] = await Promise.all([
      getAmenitiesForCluster(context.clusterId, true),
      getPendingBookings(true),
      getAllClusterBookings(context.clusterId, true),
    ]);
  } catch (err) {
    console.warn('Advertencia al cargar amenidades en admin:', err);
  }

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
    const result = await updateAmenityRules(
      String(formData.get('amenityId')),
      rules,
      Number(formData.get('capacity')),
      formData.get('requiresApproval') === 'on'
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
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">
          QoreLiving · Amenidades
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
          Agenda y Reservaciones
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Supervisa el uso en vivo de Casa Club, Asadores y Alberca para la privada activa.
        </p>
      </header>

      {/* TABS CON CALENDARIO, SOLICITUDES Y CONFIGURACIÓN */}
      <Tabs defaultValue="calendario" className="space-y-6">
        <TabsList className="flex flex-wrap gap-1 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm">
          <TabsTrigger
            value="calendario"
            className="min-h-[44px] gap-2 rounded-xl px-4 text-xs font-semibold data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700"
          >
            <Calendar size={16} />
            <span>Calendario de Reservas</span>
          </TabsTrigger>

          <TabsTrigger
            value="solicitudes"
            className="min-h-[44px] gap-2 rounded-xl px-4 text-xs font-semibold data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700"
          >
            <span>Solicitudes Pendientes</span>
            {pending.length > 0 && (
              <Badge className="ml-1 bg-amber-500 text-white hover:bg-amber-600 text-[10px]">
                {pending.length}
              </Badge>
            )}
          </TabsTrigger>

          <TabsTrigger
            value="configuracion"
            className="min-h-[44px] gap-2 rounded-xl px-4 text-xs font-semibold data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700"
          >
            <Settings2 size={16} />
            <span>Reglas y Aforos</span>
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: CALENDARIO EN VIVO */}
        <TabsContent value="calendario" className="space-y-4">
          <AmenitiesCalendar bookings={allBookings} />
        </TabsContent>

        {/* TAB 2: SOLICITUDES PENDIENTES */}
        <TabsContent value="solicitudes" className="space-y-4">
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
              <Card className="col-span-full rounded-3xl border-dashed border-slate-200 bg-white p-12 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500 mb-2" />
                <p className="text-sm font-semibold text-slate-700">No hay solicitudes pendientes</p>
                <p className="mt-1 text-xs text-slate-400">
                  Todas las reservaciones han sido atendidas o no requieren validación manual.
                </p>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* TAB 3: CONFIGURACIÓN DE REGLAS Y AFOROS */}
        <TabsContent value="configuracion" className="space-y-5">
          {amenities.map((amenity) => {
            const availableDays = getAvailableDays(amenity);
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

                  <div className="pt-3 border-t border-slate-100 flex justify-end">
                    <Button
                      type="submit"
                      className="min-h-[44px] rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white shadow-xs hover:bg-slate-800"
                    >
                      Guardar Reglas de {amenity.name}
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
