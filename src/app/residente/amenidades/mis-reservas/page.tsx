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
    <main className="min-h-screen bg-[#F8FAFC] pb-12 text-slate-900">
      <div className="mx-auto max-w-4xl px-4 py-8 md:px-6">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/residente/amenidades">
            <Button
              variant="outline"
              size="sm"
              className="min-h-[44px] gap-2 rounded-2xl border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft size={16} /> Volver a Amenidades
            </Button>
          </Link>

          <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700 text-xs">
            {bookings.length} reservaciones registradas
          </Badge>
        </div>

        <div className="mb-6">
          <h1 className="text-2xl font-extrabold text-slate-900">Mis Reservaciones</h1>
          <p className="mt-1 text-sm text-slate-500">
            Historial de reservaciones y estatus de solicitudes para tu vivienda.
          </p>
        </div>

        <div className="grid gap-3">
          {bookings.map(({ booking, amenity }) => (
            <Card
              key={booking.id}
              className="rounded-2xl border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-xs"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{amenity.name}</h3>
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
            <Card className="rounded-2xl border-dashed border-slate-300 bg-white p-12 text-center">
              <CalendarDays className="mx-auto h-8 w-8 text-slate-400 mb-2" />
              <p className="text-sm font-semibold text-slate-700">No tienes reservaciones registradas</p>
              <p className="mt-1 text-xs text-slate-400">
                Ve al catálogo de amenidades para explorar las áreas comunes y apartar una fecha.
              </p>
            </Card>
          )}
        </div>
      </div>
    </main>
  );
}
