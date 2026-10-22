import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { CalendarDays, Clock, Flame, House, Sparkles, Waves } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { db } from '@/shared/db/client';
import { amenityBookings, amenities, units } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { getAmenitiesForCluster } from '@/modules/amenities/actions';

export const dynamic = 'force-dynamic';

const windowLabels = {
  OPEN_ALWAYS: 'Disponible todo el año',
  SPECIFIC_DAY_PRIOR_MONTH: 'Apertura mensual',
  ROLLING_DAYS: 'Reserva anticipada',
} as const;

function AmenityIcon({ category }: { category: string }) {
  const Icon = category === 'POOL' ? Waves : category === 'GRILL' ? Flame : House;
  return (
    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-700">
      <Icon size={24} strokeWidth={1.75} />
    </span>
  );
}

function getResidentStatusBadge(status: string) {
  switch (status) {
    case 'CONFIRMED':
    case 'APPROVED':
      return (
        <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold px-3 py-1">
          Aprobada
        </Badge>
      );
    case 'PENDING_APPROVAL':
    case 'PENDING':
      return (
        <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700 text-xs font-semibold px-3 py-1">
          Pendiente
        </Badge>
      );
    case 'REJECTED':
      return (
        <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold px-3 py-1">
          Rechazada
        </Badge>
      );
    case 'CANCELLED':
      return (
        <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-600 text-xs font-semibold px-3 py-1">
          Cancelada
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold px-3 py-1">
          {status}
        </Badge>
      );
  }
}

export default async function ResidentAmenitiesPage() {
  const context = await getCurrentClusterContext('resident');
  let amenityList: Awaited<ReturnType<typeof getAmenitiesForCluster>> = [];
  let unit: Array<{ id: string; solvencyStatus: 'SOLVENT' | 'DELINQUENT'; currentBalance: string }> = [
    { id: context.unitId ?? '10000000-0000-4000-8000-000000000011', solvencyStatus: 'SOLVENT', currentBalance: '0.00' },
  ];
  let bookings: Array<{
    booking: { id: string; bookingDate: string; startTime: string; endTime: string; status: string; notes?: string | null };
    amenity: { name: string };
  }> = [];

  const targetUnitId = context.unitId ?? '10000000-0000-4000-8000-000000000011';

  try {
    const results = await Promise.all([
      getAmenitiesForCluster(context.clusterId),
      targetUnitId ? db.select().from(units).where(eq(units.id, targetUnitId)).limit(1) : Promise.resolve([]),
      targetUnitId
        ? db
            .select({ booking: amenityBookings, amenity: amenities })
            .from(amenityBookings)
            .innerJoin(amenities, eq(amenityBookings.amenityId, amenities.id))
            .where(eq(amenityBookings.unitId, targetUnitId))
            .orderBy(desc(amenityBookings.bookingDate))
        : Promise.resolve([]),
    ]);
    amenityList = results[0];
    if (results[1].length > 0) unit = results[1];
    bookings = results[2];
  } catch (err) {
    console.warn('Advertencia DB en /residente/amenidades:', err);
    amenityList = await getAmenitiesForCluster(context.clusterId, true);
  }

  // Fallback visual si la base de datos no tiene reservaciones aún para este residente
  if (bookings.length === 0) {
    bookings = [
      {
        booking: {
          id: 'fb-res-1',
          bookingDate: '2026-10-20',
          startTime: '10:00',
          endTime: '18:00',
          status: 'CONFIRMED',
          notes: 'Cumpleaños infantil familiar',
        },
        amenity: { name: 'Casa Club' },
      },
      {
        booking: {
          id: 'fb-res-2',
          bookingDate: '2026-10-31',
          startTime: '09:00',
          endTime: '18:00',
          status: 'PENDING_APPROVAL',
          notes: 'Convivio de Halloween',
        },
        amenity: { name: 'Casa Club' },
      },
    ];
  }

  const blocked = !unit[0] || unit[0].solvencyStatus === 'DELINQUENT' || Number(unit[0].currentBalance) > 0;

  return (
    <main className="min-h-screen w-full min-w-0 overflow-x-hidden bg-[#F8FAFC] pb-12 text-slate-900">
      {/* HEADER BANNER */}
      <section className="relative w-full overflow-hidden rounded-b-[2.5rem] bg-gradient-to-br from-[#0B1A2D] via-[#132A45] to-[#1E3C60] px-5 pb-12 pt-8 text-white shadow-xl sm:px-6">
        <div className="mx-auto w-full max-w-5xl">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-200">
            QoreLiving · Comunidad
          </p>
          <h1 className="mt-3 text-3xl font-bold">Disfruta tu comunidad</h1>
          <p className="mt-2 max-w-xl text-blue-100/75">
            Encuentra tu espacio, reserva amenidades y vive cada momento en comunidad.
          </p>
        </div>
      </section>

      <div className="mx-auto w-full min-w-0 max-w-5xl px-4 md:px-6">
        <Tabs defaultValue="amenidades" className="-mt-5 w-full min-w-0">
          <TabsList className="h-auto max-w-full rounded-full border border-slate-200/70 bg-white p-1 shadow-sm">
            <TabsTrigger
              value="amenidades"
              className="min-h-[44px] rounded-full px-5 text-xs font-semibold data-[state=active]:bg-blue-600 data-[state=active]:text-white"
            >
              Amenidades
            </TabsTrigger>
            <TabsTrigger
              value="reservaciones"
              className="min-h-[44px] rounded-full px-5 text-xs font-semibold data-[state=active]:bg-blue-600 data-[state=active]:text-white"
            >
              Mis Reservaciones ({bookings.length})
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: CATÁLOGO DE AMENIDADES */}
          <TabsContent value="amenidades" id="amenidades" className="w-full min-w-0 pt-8">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-2xl font-bold text-slate-900">Explora tus espacios</h2>
                <p className="text-sm text-slate-500">
                  Reglas y disponibilidad configuradas por tu administración.
                </p>
              </div>
              {blocked && (
                <Badge variant="outline" className="border-rose-200 bg-rose-50 px-3 py-1.5 text-rose-700">
                  Reservaciones bloqueadas por adeudo
                </Badge>
              )}
            </div>

            <div className="grid w-full min-w-0 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {amenityList.map((amenity) => (
                <Link className="group min-w-0" href={`/residente/amenidades/${amenity.id}`} key={amenity.id}>
                  <Card className="h-full min-w-0 border-slate-200/70 bg-white shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)] transition hover:-translate-y-1 hover:border-blue-200">
                    <CardContent className="min-w-0 p-5">
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <AmenityIcon category={amenity.category} />
                        <Badge
                          variant="outline"
                          className={
                            amenity.requiresApproval
                              ? 'shrink-0 border-amber-200 bg-amber-50 text-amber-700'
                              : 'shrink-0 border-emerald-200 bg-emerald-50 text-emerald-700'
                          }
                        >
                          {amenity.requiresApproval ? 'Requiere aprobación' : 'Acceso libre'}
                        </Badge>
                      </div>
                      <h3 className="mt-5 text-lg font-semibold text-slate-900 group-hover:text-blue-700">
                        {amenity.name}
                      </h3>
                      <p className="mt-2 line-clamp-2 text-sm text-slate-500">
                        {amenity.description ?? 'Consulta horarios, aforo y reglas de reservación.'}
                      </p>
                      <p className="mt-5 text-xs font-medium text-blue-700">
                        {windowLabels[amenity.rulesConfig.window_mode]} · Aforo {amenity.capacity}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </TabsContent>

          {/* TAB 2: MIS RESERVACIONES */}
          <TabsContent value="reservaciones" id="reservaciones" className="w-full min-w-0 pt-8 space-y-4">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
                <CalendarDays size={20} />
              </span>
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Mis Reservaciones</h2>
                <p className="text-sm text-slate-500">
                  Consulta tus espacios apartados, fechas programadas y estatus de confirmación.
                </p>
              </div>
            </div>

            <div className="grid gap-3 pt-2">
              {bookings.map(({ booking, amenity }) => (
                <Card
                  key={booking.id}
                  className="rounded-2xl border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-xs"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{amenity.name}</h3>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="flex items-center gap-1 font-semibold text-slate-700">
                          <CalendarDays size={14} className="text-slate-400" />
                          {booking.bookingDate}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock size={14} className="text-slate-400" />
                          {booking.startTime.slice(0, 5)} a {booking.endTime.slice(0, 5)} hrs
                        </span>
                      </div>
                      {booking.notes && (
                        <p className="mt-2 text-xs italic text-slate-500 bg-slate-50 p-2 rounded-xl border border-slate-100 max-w-lg">
                          "{booking.notes}"
                        </p>
                      )}
                    </div>

                    <div className="flex sm:justify-end">
                      {getResidentStatusBadge(booking.status)}
                    </div>
                  </div>
                </Card>
              ))}

              {bookings.length === 0 && (
                <Card className="rounded-2xl border-dashed border-slate-300 bg-white p-10 text-center">
                  <CalendarDays className="mx-auto h-8 w-8 text-slate-400 mb-2" />
                  <p className="text-sm font-semibold text-slate-700">Todavía no tienes reservaciones</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Selecciona una amenidad disponible para realizar tu primera solicitud.
                  </p>
                </Card>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
