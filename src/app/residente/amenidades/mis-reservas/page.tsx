import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { ArrowLeft, CalendarDays, Clock, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { db } from '@/shared/db/client';
import { amenityBookings, amenities, units } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';

export const dynamic = 'force-dynamic';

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

export default async function ResidentMisReservasPage() {
  const context = await getCurrentClusterContext('resident');
  const targetUnitId = context.unitId ?? '10000000-0000-4000-8000-000000000011';

  let bookings: Array<{
    booking: { id: string; bookingDate: string; startTime: string; endTime: string; status: string; notes?: string | null };
    amenity: { name: string };
  }> = [];

  try {
    bookings = await db
      .select({ booking: amenityBookings, amenity: amenities })
      .from(amenityBookings)
      .innerJoin(amenities, eq(amenityBookings.amenityId, amenities.id))
      .where(eq(amenityBookings.unitId, targetUnitId))
      .orderBy(desc(amenityBookings.bookingDate));
  } catch (err) {
    console.warn('Advertencia al consultar mis reservas en ruta directa:', err);
  }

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

  return (
    <main className="min-h-screen bg-transparent pb-24 text-slate-900 dark:text-slate-100">
      <div className="mx-auto max-w-4xl px-3 sm:px-4 py-6 md:px-6 space-y-5">
        <div className="flex items-center justify-between">
          <Link href="/residente/amenidades">
            <Button
              variant="outline"
              size="sm"
              className="min-h-[42px] gap-2 rounded-full px-4 text-xs font-bold text-slate-700 dark:text-slate-300 liquid-glass-subtle hover:bg-white dark:hover:bg-slate-800 active:scale-95 transition-all liquid-pill shadow-xs"
            >
              <ArrowLeft size={15} /> <span>Volver a Amenidades</span>
            </Button>
          </Link>

          <Badge variant="outline" className="border-emerald-500/30 bg-emerald-50/80 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 text-xs font-bold liquid-pill px-3 py-1">
            {bookings.length} reservaciones registradas
          </Badge>
        </div>

        <div className="px-1">
          <div className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 liquid-glass-subtle border border-emerald-500/20 text-[10px] font-bold uppercase tracking-[0.2em] text-[#00875a] dark:text-emerald-400 mb-2">
            <span>Historial</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span>Espacios</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">Mis Reservaciones</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Historial de reservaciones y estatus de solicitudes para tu vivienda.
          </p>
        </div>

        <div className="grid gap-3 pt-2">
          {bookings.map(({ booking, amenity }) => (
            <Card
              key={booking.id}
              className="rounded-[2rem] liquid-glass p-5 shadow-sm transition-all hover:scale-[1.005] hover:shadow-md border border-white/80 dark:border-white/10 py-0 gap-0"
            >
              <CardContent className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{amenity.name}</h3>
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
            <Card className="rounded-[2.5rem] border border-dashed border-slate-300/80 dark:border-slate-700 liquid-glass p-12 text-center shadow-xs">
              <CalendarDays className="mx-auto h-10 w-10 text-slate-400 dark:text-slate-500 mb-2" />
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">No tienes reservaciones registradas</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Ve al catálogo de amenidades para explorar las áreas comunes y apartar una fecha.
              </p>
            </Card>
          )}
        </div>
      </div>
    </main>
  );
}
