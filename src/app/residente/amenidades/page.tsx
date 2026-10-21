import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { CalendarDays, Flame, House, Waves } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { db } from '@/shared/db/client';
import { amenityBookings, amenities, units } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { getAmenitiesForCluster } from '@/modules/amenities/actions';

export const dynamic = 'force-dynamic';
const windowLabels = { OPEN_ALWAYS: 'Disponible todo el año', SPECIFIC_DAY_PRIOR_MONTH: 'Apertura mensual', ROLLING_DAYS: 'Reserva anticipada' } as const;

function AmenityIcon({ category }: { category: string }) {
  const Icon = category === 'POOL' ? Waves : category === 'GRILL' ? Flame : House;
  return <span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-700"><Icon size={24} strokeWidth={1.75} /></span>;
}

export default async function ResidentAmenitiesPage() {
  const context = await getCurrentClusterContext('resident');
  let amenityList: Awaited<ReturnType<typeof getAmenitiesForCluster>> = [];
  let unit: Array<{ id: string; solvencyStatus: 'SOLVENT' | 'DELINQUENT'; currentBalance: string }> = [
    { id: context.unitId ?? '10000000-0000-4000-8000-000000000011', solvencyStatus: 'SOLVENT', currentBalance: '0.00' }
  ];
  let bookings: Array<{ booking: { id: string; bookingDate: string; startTime: string; endTime: string; status: string }; amenity: { name: string } }> = [];

  try {
    const results = await Promise.all([
      getAmenitiesForCluster(context.clusterId),
      context.unitId ? db.select().from(units).where(eq(units.id, context.unitId)).limit(1) : Promise.resolve([]),
      context.unitId ? db.select({ booking: amenityBookings, amenity: amenities }).from(amenityBookings).innerJoin(amenities, eq(amenityBookings.amenityId, amenities.id)).where(eq(amenityBookings.unitId, context.unitId)).orderBy(desc(amenityBookings.bookingDate)) : Promise.resolve([])
    ]);
    amenityList = results[0];
    if (results[1].length > 0) unit = results[1];
    bookings = results[2];
  } catch (err) {
    console.warn('Advertencia DB en /residente/amenidades:', err);
    amenityList = await getAmenitiesForCluster(context.clusterId, true);
  }
  const blocked = !unit[0] || unit[0].solvencyStatus === 'DELINQUENT' || Number(unit[0].currentBalance) > 0;

  return <main className="min-h-screen w-full min-w-0 overflow-x-hidden bg-[#F8FAFC] pb-12 text-slate-900"><section className="relative w-full overflow-hidden rounded-b-[2.5rem] bg-gradient-to-br from-[#0B1A2D] via-[#132A45] to-[#1E3C60] px-5 pb-12 pt-8 text-white shadow-xl sm:px-6"><div className="mx-auto w-full max-w-5xl"><p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-200">QoreLiving · Comunidad</p><h1 className="mt-3 text-3xl font-bold">Disfruta tu comunidad</h1><p className="mt-2 max-w-xl text-blue-100/75">Encuentra tu espacio, reserva amenidades y vive cada momento en comunidad.</p></div></section><div className="mx-auto w-full min-w-0 max-w-5xl px-4 md:px-6"><Tabs defaultValue="amenidades" className="-mt-5 w-full min-w-0"><TabsList className="h-auto max-w-full rounded-full border border-slate-200/70 bg-white p-1 shadow-sm"><TabsTrigger value="amenidades" className="min-h-11 rounded-full px-5 data-[state=active]:bg-blue-600 data-[state=active]:text-white">Amenidades</TabsTrigger><TabsTrigger value="reservaciones" className="min-h-11 rounded-full px-5 data-[state=active]:bg-blue-600 data-[state=active]:text-white">Reservaciones</TabsTrigger></TabsList><TabsContent value="amenidades" id="amenidades" className="w-full min-w-0 pt-8"><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div className="min-w-0"><h2 className="text-2xl font-bold text-slate-900">Explora tus espacios</h2><p className="text-sm text-slate-500">Reglas y disponibilidad configuradas por tu administración.</p></div>{blocked && <Badge variant="outline" className="border-rose-200 bg-rose-50 px-3 py-1.5 text-rose-700">Reservaciones bloqueadas por adeudo</Badge>}</div><div className="grid w-full min-w-0 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">{amenityList.map((amenity) => <Link className="group min-w-0" href={`/residente/amenidades/${amenity.id}`} key={amenity.id}><Card className="h-full min-w-0 border-slate-200/70 bg-white shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)] transition hover:-translate-y-1 hover:border-blue-200"><CardContent className="min-w-0 p-5"><div className="flex min-w-0 items-start justify-between gap-3"><AmenityIcon category={amenity.category} /><Badge variant="outline" className={amenity.requiresApproval ? 'shrink-0 border-amber-200 bg-amber-50 text-amber-700' : 'shrink-0 border-emerald-200 bg-emerald-50 text-emerald-700'}>{amenity.requiresApproval ? 'Requiere aprobación' : 'Acceso libre'}</Badge></div><h3 className="mt-5 text-lg font-semibold text-slate-900 group-hover:text-blue-700">{amenity.name}</h3><p className="mt-2 line-clamp-2 text-sm text-slate-500">{amenity.description ?? 'Consulta horarios, aforo y reglas de reservación.'}</p><p className="mt-5 text-xs font-medium text-blue-700">{windowLabels[amenity.rulesConfig.window_mode]} · Aforo {amenity.capacity}</p></CardContent></Card></Link>)}</div></TabsContent><TabsContent value="reservaciones" id="reservaciones" className="w-full min-w-0 pt-8"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><CalendarDays size={20} /></span><div><h2 className="text-2xl font-bold text-slate-900">Mis reservaciones</h2><p className="text-sm text-slate-500">Consulta tus espacios apartados.</p></div></div><div className="mt-4 space-y-3">{bookings.map(({ booking, amenity }) => <Card className="border-slate-200/70 bg-white shadow-sm" key={booking.id}><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold text-slate-900">{amenity.name}</p><p className="text-sm text-slate-500">{booking.bookingDate} · {booking.startTime}–{booking.endTime}</p></div><Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">{booking.status}</Badge></CardContent></Card>)}{bookings.length === 0 && <Card className="border-dashed border-slate-300 bg-white"><CardContent className="p-6 text-sm text-slate-500">Todavía no tienes reservaciones.</CardContent></Card>}</div></TabsContent></Tabs></div></main>;
}
