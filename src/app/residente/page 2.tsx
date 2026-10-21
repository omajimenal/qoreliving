import { and, asc, eq, gte, inArray, sql } from 'drizzle-orm';
import { AlertTriangle, Bell, CalendarDays, ChevronDown, Diamond, FileText, Home, Menu, Newspaper, Package, QrCode, Sparkles, Users, Wallet } from 'lucide-react';
import Link from 'next/link';
import { db } from '@/shared/db/client';
import { amenityBookings, amenities, clusters, developments, parcels, units } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';

export const dynamic = 'force-dynamic';

const quickActions = [
  { label: 'QR', href: '/residente/qr', icon: QrCode, tone: 'text-slate-700' },
  { label: 'Finanzas', href: '/residente/finanzas', icon: Wallet, tone: 'text-slate-700' },
  { label: 'Amenidades', href: '/residente/amenidades', icon: Sparkles, tone: 'text-slate-700' },
  { label: 'Calendario', href: '/residente/amenidades#reservaciones', icon: CalendarDays, tone: 'text-slate-700' },
  { label: 'Documentos', href: '/residente/finanzas#recibos', icon: FileText, tone: 'text-slate-700' },
  { label: 'Mis Paquetes', href: '/residente/paquetes', icon: Package, tone: 'text-slate-700' },
  { label: 'Mi Unidad', href: '/residente/finanzas', icon: Home, tone: 'text-slate-700' },
  { label: 'Incidencias', href: '/residente/incidencias', icon: AlertTriangle, tone: 'text-slate-700' },
  { label: 'Visitas', href: '/residente/visitas', icon: Users, tone: 'text-slate-700' }
] as const;

export default async function ResidentHomePage() {
  const context = await getCurrentClusterContext('resident');
  const { featureFlags } = context;
  const today = new Date().toISOString().slice(0, 10);
  const [clusterRow, unitRow, nextBooking, parcelCount] = context.unitId ? await Promise.all([
    db.select({ cluster: clusters, development: developments }).from(clusters).innerJoin(developments, eq(developments.id, clusters.developmentId)).where(eq(clusters.id, context.clusterId)).limit(1),
    db.select().from(units).where(and(eq(units.id, context.unitId), eq(units.clusterId, context.clusterId))).limit(1),
    featureFlags.has_amenities && featureFlags.amenities_booking_system ? db.select({ booking: amenityBookings, amenity: amenities }).from(amenityBookings).innerJoin(amenities, eq(amenities.id, amenityBookings.amenityId)).where(and(eq(amenityBookings.unitId, context.unitId), gte(amenityBookings.bookingDate, today), inArray(amenityBookings.status, ['PENDING_APPROVAL', 'CONFIRMED']))).orderBy(asc(amenityBookings.bookingDate)).limit(1) : Promise.resolve([]),
    featureFlags.has_parcel_management ? db.select({ count: sql<number>`count(*)::int` }).from(parcels).where(and(eq(parcels.unitId, context.unitId), inArray(parcels.status, ['IN_GUARD_BOOTH', 'IN_VAULT']))) : Promise.resolve([{ count: 0 }])
  ]) : [[], [], [], [{ count: 0 }]];
  const cluster = clusterRow[0];
  const unit = unitRow[0];
  const booking = nextBooking[0];
  const packages = Number(parcelCount[0]?.count ?? 0);
  const bookingSummary = booking ? `${booking.amenity.name} · ${booking.booking.bookingDate}` : 'No tienes reservaciones activas';
  const enabledQuickActions = quickActions.filter(({ label }) => {
    if (label === 'Amenidades' || label === 'Calendario') return featureFlags.has_amenities && featureFlags.amenities_booking_system;
    if (label === 'Visitas') return featureFlags.has_security_booth;
    if (label === 'Mis Paquetes') return featureFlags.has_parcel_management;
    return true;
  });
  const balance = Number(unit?.currentBalance ?? 0);
  return <main className="min-h-screen bg-[#F4F6F9] pb-24 text-slate-900"><div className="mx-auto w-full max-w-md px-4 pt-4 md:max-w-none"><section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B1A2D] via-[#132A45] to-[#1E3C60] p-6 text-white shadow-xl"><div className="flex items-center justify-between"><span className="flex items-center gap-1 text-sm font-medium text-white/90"><span className="grid h-8 w-8 place-items-center rounded-xl bg-white/10"><Home size={16} /></span>Senderos Mz18 Lt1<ChevronDown size={16} /></span><span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white backdrop-blur-md">Residente</span></div><p className="mt-7 text-xs font-semibold uppercase tracking-[0.25em] text-blue-200">Mi comunidad</p><h1 className="mt-2 text-2xl font-bold tracking-tight">SENDEROS MZ18 LT1</h1><p className="mt-1 text-sm text-blue-100/75">{cluster?.development.locationCity ?? 'Tecámac'} · {unit?.unitNumber ?? 'Mi unidad'}</p></section><Link href="/residente/finanzas" className="mt-4 block rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)] transition hover:border-emerald-300"><p className="text-xs uppercase tracking-wider text-emerald-700/70">Estado de cuenta</p><div className="mt-2 flex items-end justify-between"><p className={`text-lg font-bold ${balance > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>{balance > 0 ? `Adeudo $${balance.toLocaleString('es-MX', { minimumFractionDigits: 2 })}` : 'Al corriente'}</p><span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 text-emerald-700"><Wallet size={20} /></span></div></Link><section className="my-5 grid grid-cols-3 gap-3.5 md:grid-cols-3 lg:grid-cols-4 md:gap-4">{enabledQuickActions.map(({ label, href, icon: Icon, tone }) => <Link href={href} key={label} className="flex aspect-square flex-col items-center justify-center rounded-2xl border border-slate-100 bg-white p-4 text-center text-slate-800 shadow-[0_4px_16px_rgba(0,0,0,0.04)] transition-all duration-150 active:scale-95"><Icon className={tone} size={24} strokeWidth={1.75} /><span className="mt-2 text-xs font-semibold tracking-tight">{label}</span></Link>)}</section><section className="grid gap-3 md:grid-cols-2">{featureFlags.has_amenities && featureFlags.amenities_booking_system && <Link href="/residente/amenidades" className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:border-blue-200"><span className="flex min-w-0 items-center gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500 text-white shadow-md shadow-blue-500/20"><Diamond size={22} /></span><span className="min-w-0"><span className="block text-sm font-semibold text-slate-900">Reservaciones</span><span className="mt-1 block truncate text-xs text-slate-500">{bookingSummary}</span></span></span><span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-50 text-slate-400"><ChevronDown className="-rotate-90" size={16} /></span></Link>}{featureFlags.has_parcel_management && <Link href="/residente/paquetes" className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:border-amber-200"><span className="flex min-w-0 items-center gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-md shadow-amber-500/20"><Package size={22} /></span><span className="min-w-0"><span className="block text-sm font-semibold text-slate-900">Mis paquetes</span><span className="mt-1 block truncate text-xs text-slate-500">{packages ? `${packages} pendiente${packages === 1 ? '' : 's'} por recoger` : 'No tienes paquetes pendientes'}</span></span></span><span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-50 text-slate-400"><ChevronDown className="-rotate-90" size={16} /></span></Link>}</section></div></main>;
}
