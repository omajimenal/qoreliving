import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import Link from 'next/link';
import { ArrowLeft, CalendarDays, Users } from 'lucide-react';
import { db } from '@/shared/db/client';
import { units } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { getAmenityDetails, getBookedDatesForAmenity, requestBooking } from '@/modules/amenities/actions';
import { BookingDateField } from '@/modules/amenities/booking-date-field';
import type { AmenityRulesConfig } from '@/shared/types/core';

export const dynamic = 'force-dynamic';
const dayNames = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export default async function AmenityDetailsPage({ params }: { params: { id: string } }) {
  const context = await getCurrentClusterContext('resident');
  const amenity = await getAmenityDetails(params.id);
  const rawRules = amenity.rulesConfig as (Partial<AmenityRulesConfig> & { booking_mode?: 'OPEN' | 'APPROVAL_REQUIRED'; capacity?: number }) | null | undefined;
  const availableDays: number[] = Array.isArray(rawRules?.available_days) ? rawRules.available_days : [1, 2, 3, 4, 5, 6, 7];
  const rules = { booking_mode: rawRules?.booking_mode ?? (amenity.requiresApproval ? 'APPROVAL_REQUIRED' : 'OPEN'), window_mode: rawRules?.window_mode ?? 'OPEN_ALWAYS', capacity: Number(rawRules?.capacity ?? amenity.capacity ?? 0), max_active_bookings: rawRules?.max_active_bookings ?? 1, available_days: availableDays, open_day_of_prior_month: rawRules?.open_day_of_prior_month, rolling_days_advance: rawRules?.rolling_days_advance, is_full_day: rawRules?.is_full_day ?? false, open_time: rawRules?.open_time, close_time: rawRules?.close_time };
  let unit: Array<{ id: string; solvencyStatus: 'SOLVENT' | 'DELINQUENT'; currentBalance: string }> = [
    { id: context.unitId ?? '10000000-0000-4000-8000-000000000011', solvencyStatus: 'SOLVENT', currentBalance: '0.00' }
  ];
  if (context.unitId) {
    try {
      const rows = await db.select().from(units).where(eq(units.id, context.unitId)).limit(1);
      if (rows.length > 0) unit = rows;
    } catch (err) {
      console.warn('Advertencia DB al consultar unidad:', err);
    }
  }
  const blocked = !unit[0] || unit[0].solvencyStatus === 'DELINQUENT' || Number(unit[0].currentBalance) > 0;
  const today = new Date().toISOString().slice(0, 10);
  const todayDate = new Date(`${today}T00:00:00.000Z`);
  const months = Array.from({ length: 13 }, (_, index) => { const date = new Date(todayDate); date.setUTCMonth(todayDate.getUTCMonth() + index); return { month: date.getUTCMonth() + 1, year: date.getUTCFullYear() }; });
  const bookedDates = [...new Set((await Promise.all(months.map(({ month, year }) => getBookedDatesForAmenity(params.id, month, year)))).flat())];
  async function submitBooking(formData: FormData) { 'use server'; const result = await requestBooking({ unitId: context.unitId ?? '', amenityId: params.id, bookingDate: String(formData.get('bookingDate')), startTime: String(formData.get('startTime')), endTime: String(formData.get('endTime')), notes: String(formData.get('notes') ?? '') }); if (!result.ok) throw new Error(result.message); revalidatePath('/residente/amenidades'); revalidatePath(`/residente/amenidades/${params.id}`); }
  return <main className="min-h-screen bg-[#F4F6F9] p-4 text-slate-900 md:p-8"><div className="mx-auto max-w-4xl"><Link className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-900" href="/residente/amenidades"><ArrowLeft size={16} />Volver a amenidades</Link><section className="mt-4 rounded-3xl border border-slate-200/70 bg-white p-5 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)] md:p-7"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-700">{amenity.category}</p><h1 className="mt-2 text-3xl font-bold text-slate-900">{amenity.name}</h1></div>{amenity.requiresApproval && <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">Requiere aprobación</span>}</div><p className="mt-5 text-slate-500">{amenity.description ?? 'Disfruta este espacio de tu comunidad.'}</p><div className="mt-6 grid gap-3 sm:grid-cols-3"><div className="rounded-2xl bg-blue-50 p-4"><Users className="text-blue-700" size={19} /><p className="mt-3 text-xs text-slate-500">Aforo</p><p className="mt-1 font-semibold text-slate-900">{rules.capacity} personas</p></div><div className="rounded-2xl bg-slate-50 p-4"><CalendarDays className="text-slate-600" size={19} /><p className="mt-3 text-xs text-slate-500">Horario</p><p className="mt-1 font-semibold text-slate-900">{rules.open_time ?? 'Todo el día'}{rules.close_time ? `–${rules.close_time}` : ''}</p></div><div className="rounded-2xl bg-amber-50 p-4"><p className="text-xs text-amber-700">Apertura</p><p className="mt-1 font-semibold text-slate-900">{rules.window_mode === 'OPEN_ALWAYS' ? 'Todo el año' : rules.window_mode === 'ROLLING_DAYS' ? `${rules.rolling_days_advance ?? 0} días` : `Día ${rules.open_day_of_prior_month ?? 1} previo`}</p></div></div><div className="mt-7"><h2 className="font-semibold text-slate-900">Días disponibles</h2><div className="mt-3 grid grid-cols-7 gap-2">{dayNames.map((day, index) => { const enabled = availableDays.includes(index + 1); return <div className={`rounded-xl border p-2 text-center text-xs ${enabled ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-rose-200 bg-rose-50 text-rose-700'}`} key={day}><div className="text-base">{enabled ? '✓' : '✕'}</div><div className="mt-1">{day}</div></div>; })}</div></div>{blocked && <div className="mt-7 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700">Para apartar amenidades debes encontrarte al corriente con tus cuotas de mantenimiento</div>}<form action={submitBooking} className="mt-7 space-y-4 border-t border-slate-100 pt-6"><h2 className="text-xl font-semibold text-slate-900">Solicitar reservación</h2><BookingDateField availableDays={availableDays} bookedDates={bookedDates} minDate={today} /><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm text-slate-600">Desde<input required className="mt-1 h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-slate-900" name="startTime" type="time" defaultValue={rules.open_time ?? '09:00'} /></label><label className="text-sm text-slate-600">Hasta<input required className="mt-1 h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-slate-900" name="endTime" type="time" defaultValue={rules.close_time ?? '18:00'} /></label></div><label className="block text-sm text-slate-600">Notas opcionales<textarea className="mt-1 min-h-20 w-full rounded-xl border border-slate-200 bg-white p-3 text-slate-900" name="notes" maxLength={1000} /></label><button className="min-h-12 w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white shadow-md shadow-blue-500/20 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400" disabled={blocked} type="submit">Solicitar Reservación</button></form></section></div></main>;
}
