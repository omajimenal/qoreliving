import Link from 'next/link';
import { CalendarDays, QrCode, Sparkles } from 'lucide-react';
import { and, eq, gte, lte, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { amenityBookings, amenities } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AppShell } from '@/shared/components/AppShell';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function ClubhouseHubPage() {
  const context = await getCurrentClusterContext('protected');
  if (!['CLUBHOUSE_STAFF', 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) redirect('/login?error=forbidden');
  const today = new Date().toISOString().slice(0, 10);
  let events: Array<{ booking: { id: string; startTime: string; endTime: string }; amenity: { name: string } }> = [];
  let amenityMetric = [{ count: 3 }];
  try {
    const results = await Promise.all([
      db.select({ booking: amenityBookings, amenity: amenities }).from(amenityBookings).innerJoin(amenities, eq(amenities.id, amenityBookings.amenityId)).where(and(eq(amenities.clusterId, context.clusterId), eq(amenityBookings.bookingDate, today), eq(amenityBookings.status, 'CONFIRMED'))).orderBy(amenityBookings.startTime),
      db.select({ count: sql<number>`count(*)::int` }).from(amenities).where(and(eq(amenities.clusterId, context.clusterId), eq(amenities.isActive, true)))
    ]);
    events = results[0];
    amenityMetric = results[1];
  } catch (err) {
    console.warn('Advertencia DB en /clubhouse:', err);
  }
  return <AppShell context={context}><section className="mx-auto max-w-5xl"><header className="mb-8"><p className="text-sm font-semibold uppercase tracking-[0.25em] text-emerald-400">QoreLiving · Casa Club</p><h2 className="mt-2 text-3xl font-bold">Centro de amenidades</h2><p className="mt-2 text-slate-400">Valida accesos y consulta las actividades reservadas para hoy.</p></header><div className="grid gap-4 md:grid-cols-2"><Link href="/clubhouse/scanner" className="group rounded-2xl border border-slate-800 bg-slate-900 p-6 transition-all duration-150 hover:-translate-y-0.5 hover:border-emerald-500/40"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300"><QrCode size={24} /></span><h3 className="mt-5 text-lg font-bold group-hover:text-emerald-300">Escáner QR de amenidad</h3><p className="mt-2 text-sm text-slate-400">Valida el acceso de residentes en Casa Club y Alberca.</p><p className="mt-5 text-sm font-semibold text-slate-200">{Number(amenityMetric[0]?.count ?? 0)} amenidades activas</p></Link><div className="rounded-2xl border border-slate-800 bg-slate-900 p-6"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-400/10 text-violet-300"><CalendarDays size={24} /></span><h3 className="mt-5 text-lg font-bold">Eventos de hoy</h3><p className="mt-2 text-sm text-slate-400">{events.length ? `${events.length} reservación${events.length === 1 ? '' : 'es'} confirmada${events.length === 1 ? '' : 's'}` : 'No hay eventos reservados para hoy.'}</p><div className="mt-4 space-y-2">{events.slice(0, 3).map(({ booking, amenity }) => <div key={booking.id} className="rounded-xl bg-slate-950/60 px-3 py-2 text-xs"><span className="font-semibold text-violet-200">{amenity.name}</span><span className="ml-2 text-slate-500">{booking.startTime}–{booking.endTime}</span></div>)}</div></div></div><div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-400/10 text-sky-300"><Sparkles size={20} /></span><p className="text-sm text-slate-300">La validación consulta la solvencia vigente de la unidad antes de permitir el acceso.</p></div></div></section></AppShell>;
}
