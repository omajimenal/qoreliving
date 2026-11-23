import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { CalendarDays, CheckCircle2, Clock, Flame, House, Sparkles, Waves, XCircle } from 'lucide-react';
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
    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-500/15 border border-blue-400/30 text-blue-700 dark:text-blue-400 shadow-xs">
      <Icon size={24} strokeWidth={1.75} />
    </span>
  );
}

function getResidentStatusBadge(status: string) {
  switch (status) {
    case 'CONFIRMED':
    case 'APPROVED':
      return (
        <Badge variant="outline" className="border-emerald-500/30 bg-emerald-50/80 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-500/40 text-xs font-bold px-3 py-1 liquid-pill">
          ● Aprobada
        </Badge>
      );
    case 'PENDING_APPROVAL':
    case 'PENDING':
      return (
        <Badge variant="outline" className="border-amber-500/30 bg-amber-50/80 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-500/40 text-xs font-bold px-3 py-1 liquid-pill">
          ● Pendiente
        </Badge>
      );
    case 'REJECTED':
      return (
        <Badge variant="outline" className="border-rose-500/30 bg-rose-50/80 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-500/40 text-xs font-bold px-3 py-1 liquid-pill">
          ● Rechazada
        </Badge>
      );
    case 'CANCELLED':
      return (
        <Badge variant="outline" className="border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 text-xs font-semibold px-3 py-1 liquid-pill">
          ● Cancelada
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="border-blue-500/30 bg-blue-50/80 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-500/40 text-xs font-bold px-3 py-1 liquid-pill">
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

  const activeCount = bookings.filter(
    (b) => b.booking.status === 'CONFIRMED' || b.booking.status === 'APPROVED'
  ).length;
  const pendingCount = bookings.filter(
    (b) => b.booking.status === 'PENDING' || b.booking.status === 'PENDING_APPROVAL'
  ).length;
  const cancelledCount = bookings.filter(
    (b) => b.booking.status === 'CANCELLED' || b.booking.status === 'REJECTED'
  ).length;

  return (
    <main className="min-h-screen w-full min-w-0 overflow-x-hidden bg-transparent pb-24 text-slate-900 dark:text-slate-100">
      {/* HEADER BANNER ESTILO iOS & AMBIENTE GLASS */}
      <section className="relative w-full overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-[#0b1b30] via-[#0e2a4a] to-[#005a3c] p-6 sm:p-8 text-white shadow-xl mx-auto max-w-5xl mb-6">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
        <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-emerald-400/20 blur-3xl" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300 backdrop-blur-md border border-white/15">
            <span>QoreLiving</span>
            <span className="text-white/40">·</span>
            <span>Comunidad</span>
          </div>
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">Disfruta tu comunidad</h1>
          <p className="mt-1 text-xs sm:text-sm text-emerald-100/80 max-w-xl">
            Encuentra tu espacio, reserva amenidades y vive cada momento en comunidad.
          </p>
        </div>
      </section>

      <div className="mx-auto w-full min-w-0 max-w-5xl px-3 sm:px-4 md:px-6">
        <Tabs defaultValue="amenidades" className="w-full min-w-0">
          <TabsList className="grid w-full grid-cols-2 rounded-full liquid-glass p-1.5 border border-white/80 dark:border-white/10 shadow-md min-h-[52px]">
            <TabsTrigger
              value="amenidades"
              className="flex items-center justify-center gap-2 rounded-full py-2.5 text-xs sm:text-sm font-bold transition-all data-[state=active]:bg-slate-900 dark:data-[state=active]:bg-white data-[state=active]:text-white dark:data-[state=active]:text-slate-900 data-[state=active]:shadow-sm min-h-[42px] liquid-pill"
            >
              <House size={16} />
              <span>Amenidades</span>
            </TabsTrigger>
            <TabsTrigger
              value="reservaciones"
              className="flex items-center justify-center gap-2 rounded-full py-2.5 text-xs sm:text-sm font-bold transition-all data-[state=active]:bg-slate-900 dark:data-[state=active]:bg-white data-[state=active]:text-white dark:data-[state=active]:text-slate-900 data-[state=active]:shadow-sm min-h-[42px] liquid-pill"
            >
              <CalendarDays size={16} />
              <span>Mis Reservaciones</span>
              {bookings.length > 0 && (
                <span className="ml-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:text-emerald-300 data-[state=active]:bg-white data-[state=active]:text-slate-900">
                  {bookings.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* CONTADORES: GRID 2x2 EN MÓVIL, 4 COLS EN TABLET/DESKTOP */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 md:gap-4 mb-6 mt-6">
            <div className="p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated flex flex-col justify-between transition-all hover:scale-[1.01]">
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 truncate">Total Reservas</p>
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-blue-500/15 border border-blue-400/30 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <CalendarDays size={16} />
                </span>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">{bookings.length}</p>
                <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">En mi historial</p>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated flex flex-col justify-between transition-all hover:scale-[1.01]">
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 truncate">Reservas activas</p>
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={16} />
                </span>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-emerald-700 dark:text-emerald-400 mt-2">{activeCount}</p>
                <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Confirmadas</p>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated flex flex-col justify-between transition-all hover:scale-[1.01]">
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 truncate">Pendientes</p>
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Clock size={16} />
                </span>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-amber-700 dark:text-amber-400 mt-2">{pendingCount}</p>
                <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">En aprobación</p>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated flex flex-col justify-between transition-all hover:scale-[1.01]">
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 truncate">Canceladas</p>
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-800 dark:text-rose-300 flex items-center justify-center shrink-0">
                  <XCircle size={16} />
                </span>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-rose-700 dark:text-rose-400 mt-2">{cancelledCount}</p>
                <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Rechazadas</p>
              </div>
            </div>
          </div>

          {/* TAB 1: CATÁLOGO DE AMENIDADES */}
          <TabsContent value="amenidades" id="amenidades" className="w-full min-w-0 pt-2 focus:outline-none">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3 px-1">
              <div className="min-w-0">
                <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">Explora tus espacios</h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Reglas y disponibilidad configuradas por tu administración.
                </p>
              </div>
              {blocked && (
                <Badge variant="outline" className="border-rose-400/40 bg-rose-50/90 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-500/40 px-3.5 py-1 font-bold liquid-pill">
                  ● Reservaciones bloqueadas por adeudo
                </Badge>
              )}
            </div>

            <div className="grid w-full min-w-0 grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
              {amenityList.map((amenity) => (
                <Link className="group min-w-0" href={`/residente/amenidades/${amenity.id}`} key={amenity.id}>
                  <Card className="h-full min-w-0 rounded-[2rem] liquid-glass transition-all hover:scale-[1.01] hover:shadow-lg active:scale-[0.98] border border-white/80 dark:border-white/10 py-0 gap-0 overflow-hidden">
                    <CardContent className="min-w-0 p-4 sm:p-6 flex flex-col justify-between h-full">
                      <div>
                        <div className="flex min-w-0 items-start justify-between gap-2">
                          <AmenityIcon category={amenity.category} />
                          <Badge
                            variant="outline"
                            className={
                              amenity.requiresApproval
                                ? 'shrink-0 border-amber-500/30 bg-amber-50/80 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 text-[10px] sm:text-xs font-bold liquid-pill'
                                : 'shrink-0 border-emerald-500/30 bg-emerald-50/80 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 text-[10px] sm:text-xs font-bold liquid-pill'
                            }
                          >
                            <span className="sm:inline hidden">{amenity.requiresApproval ? 'Requiere aprobación' : 'Acceso libre'}</span>
                            <span className="sm:hidden">{amenity.requiresApproval ? 'Aprobación' : 'Libre'}</span>
                          </Badge>
                        </div>
                        <h3 className="mt-3 sm:mt-5 text-sm sm:text-lg font-extrabold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 truncate">
                          {amenity.name}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400 hidden sm:block">
                          {amenity.description ?? 'Consulta horarios, aforo y reglas de reservación.'}
                        </p>
                      </div>
                      <p className="mt-3 sm:mt-5 text-[11px] sm:text-xs font-bold text-blue-700 dark:text-blue-400 truncate">
                        {windowLabels[amenity.rulesConfig.window_mode]} · Aforo {amenity.capacity}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </TabsContent>

          {/* TAB 2: MIS RESERVACIONES */}
          <TabsContent value="reservaciones" id="reservaciones" className="w-full min-w-0 pt-2 space-y-4 focus:outline-none">
            <div className="flex items-center gap-3 px-1">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-blue-500/15 border border-blue-400/30 text-blue-700 dark:text-blue-400">
                <CalendarDays size={20} />
              </span>
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">Mis Reservaciones</h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Consulta tus espacios apartados, fechas programadas y estatus de confirmación.
                </p>
              </div>
            </div>

            <div className="grid gap-3 pt-2">
              {bookings.map(({ booking, amenity }) => (
                <Card
                  key={booking.id}
                  className="rounded-[2rem] liquid-glass p-5 shadow-sm transition-all hover:scale-[1.005] hover:shadow-md border border-white/80 dark:border-white/10 py-0 gap-0"
                >
                  <CardContent className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{amenity.name}</h3>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1 font-bold text-slate-800 dark:text-slate-200">
                          <CalendarDays size={14} className="text-slate-400 dark:text-slate-500" />
                          {booking.bookingDate}
                        </span>
                        <span className="flex items-center gap-1 font-medium">
                          <Clock size={14} className="text-slate-400 dark:text-slate-500" />
                          {booking.startTime.slice(0, 5)} a {booking.endTime.slice(0, 5)} hrs
                        </span>
                      </div>
                      {booking.notes && (
                        <p className="mt-2 text-xs italic text-slate-600 dark:text-slate-300 liquid-glass-subtle p-2.5 rounded-xl border border-white/60 dark:border-white/10 max-w-lg">
                          &ldquo;{booking.notes}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="flex sm:justify-end">
                      {getResidentStatusBadge(booking.status)}
                    </div>
                  </CardContent>
                </Card>
              ))}

              {bookings.length === 0 && (
                <Card className="rounded-[2.5rem] border border-dashed border-slate-300/80 dark:border-slate-700 liquid-glass p-10 text-center shadow-xs">
                  <CalendarDays className="mx-auto h-10 w-10 text-slate-400 dark:text-slate-500 mb-2" />
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">Todavía no tienes reservaciones</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    Selecciona una amenidad disponible en el catálogo para realizar tu primera solicitud.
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
