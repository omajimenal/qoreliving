import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowUpRight, CalendarDays, CheckCircle2, Clock, QrCode, Sparkles, Users } from 'lucide-react';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { amenityBookings, amenities } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AppShell } from '@/shared/components/AppShell';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const dynamic = 'force-dynamic';

export default async function ClubhouseHubPage() {
  const context = await getCurrentClusterContext('protected');
  if (
    !['CLUBHOUSE_STAFF', 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'].includes(
      context.role
    )
  ) {
    redirect('/login?error=forbidden');
  }

  const today = new Date().toISOString().slice(0, 10);
  let events: Array<{
    booking: { id: string; startTime: string; endTime: string };
    amenity: { name: string };
  }> = [];
  let amenityMetric = [{ count: 3 }];

  try {
    const results = await Promise.all([
      db
        .select({ booking: amenityBookings, amenity: amenities })
        .from(amenityBookings)
        .innerJoin(amenities, eq(amenities.id, amenityBookings.amenityId))
        .where(
          and(
            eq(amenities.clusterId, context.clusterId),
            eq(amenityBookings.bookingDate, today),
            eq(amenityBookings.status, 'CONFIRMED')
          )
        )
        .orderBy(amenityBookings.startTime),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(amenities)
        .where(
          and(
            eq(amenities.clusterId, context.clusterId),
            eq(amenities.isActive, true)
          )
        ),
    ]);
    events = results[0];
    amenityMetric = results[1];
  } catch (err) {
    console.warn('Advertencia DB en /clubhouse:', err);
  }

  const totalActiveAmenities = Number(amenityMetric[0]?.count ?? 0);

  return (
    <AppShell context={context}>
      <section className="mx-auto max-w-5xl space-y-6 pb-16">
        <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-emerald-700">
              QoreLiving · Casa Club
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Centro de Amenidades y Alberca
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500">
              Valida accesos en tiempo real y supervisa las reservaciones confirmadas para hoy.
            </p>
          </div>

          <Link
            href="/clubhouse/scanner"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition active:scale-[0.99]"
          >
            <QrCode size={18} />
            <span>Abrir Escáner QR</span>
          </Link>
        </header>

        {/* MÉTRICAS INTERACTIVAS: GRID CUADRADO 2x2 EN MÓVIL (< md) CON ACCESOS DIRECTOS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {/* 1. Acceso a Escáner */}
          <Link
            href="/clubhouse/scanner"
            className="group rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm flex flex-col justify-between aspect-square sm:aspect-auto sm:min-h-[110px] hover:border-emerald-500/50 hover:shadow-md transition-all active:scale-[0.98] cursor-pointer"
            title="Abrir Escáner QR"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-transform group-hover:scale-105">
                <QrCode size={18} />
              </span>
              <ArrowUpRight size={14} className="text-slate-300 group-hover:text-emerald-600 transition-colors" />
            </div>
            <div className="mt-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-emerald-700 transition-colors">
                Escáner QR
              </p>
              <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
                Cámara Lista
              </p>
            </div>
          </Link>

          {/* 2. Acceso a Reservas Hoy */}
          <a
            href="#agenda-hoy"
            className="group rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm flex flex-col justify-between aspect-square sm:aspect-auto sm:min-h-[110px] hover:border-emerald-500/50 hover:shadow-md transition-all active:scale-[0.98] cursor-pointer"
            title="Ver agenda de hoy"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700 transition-transform group-hover:scale-105">
                <CalendarDays size={18} />
              </span>
              <ArrowUpRight size={14} className="text-slate-300 group-hover:text-blue-600 transition-colors" />
            </div>
            <div className="mt-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-blue-700 transition-colors">
                Reservas Hoy
              </p>
              <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
                {events.length} confirmada{events.length === 1 ? '' : 's'}
              </p>
            </div>
          </a>

          {/* 3. Acceso a Catálogo de Amenidades */}
          <Link
            href="/admin/amenidades"
            className="group rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm flex flex-col justify-between aspect-square sm:aspect-auto sm:min-h-[110px] hover:border-emerald-500/50 hover:shadow-md transition-all active:scale-[0.98] cursor-pointer"
            title="Administrar catálogo de amenidades"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 transition-transform group-hover:scale-105">
                <Sparkles size={18} />
              </span>
              <ArrowUpRight size={14} className="text-slate-300 group-hover:text-indigo-600 transition-colors" />
            </div>
            <div className="mt-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-indigo-700 transition-colors">
                Amenidades
              </p>
              <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
                {totalActiveAmenities} activas
              </p>
            </div>
          </Link>

          {/* 4. Acceso a Solvencia y Finanzas */}
          <Link
            href="/admin/finanzas"
            className="group rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm flex flex-col justify-between aspect-square sm:aspect-auto sm:min-h-[110px] hover:border-emerald-500/50 hover:shadow-md transition-all active:scale-[0.98] cursor-pointer"
            title="Ver solvencia y finanzas del clúster"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700 transition-transform group-hover:scale-105">
                <CheckCircle2 size={18} />
              </span>
              <ArrowUpRight size={14} className="text-slate-300 group-hover:text-amber-600 transition-colors" />
            </div>
            <div className="mt-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 group-hover:text-amber-700 transition-colors">
                Solvencia
              </p>
              <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
                Verificación Activa
              </p>
            </div>
          </Link>
        </div>

        {/* ACCESO RÁPIDO Y AGENDA DE HOY */}
        <div className="grid gap-5 md:grid-cols-2">
          {/* Tarjeta de Acceso a Escáner */}
          <Link
            href="/clubhouse/scanner"
            className="group rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all duration-150 hover:border-emerald-500/50 hover:shadow-md flex flex-col justify-between"
          >
            <div>
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 transition-transform group-hover:scale-105">
                <QrCode size={24} />
              </span>
              <h3 className="mt-4 text-lg font-extrabold text-slate-900 group-hover:text-emerald-700 transition-colors">
                Escáner QR de Casa Club
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-500 leading-relaxed">
                Abre la cámara para validar carnet de residentes, reservaciones para asadores, alberca o salones.
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-700">Iniciar escaneo</span>
              <span className="text-xs text-slate-400">Cámara o manual</span>
            </div>
          </Link>

          {/* Tarjeta de Agenda del Día */}
          <Card id="agenda-hoy" className="scroll-mt-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm flex flex-col justify-between">
            <div>
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                <CalendarDays size={24} />
              </span>
              <h3 className="mt-4 text-lg font-extrabold text-slate-900">
                Eventos Reservados Hoy
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-slate-500">
                {events.length
                  ? `${events.length} reservación${events.length === 1 ? '' : 'es'} confirmada${events.length === 1 ? '' : 's'}`
                  : 'No hay actividades reservadas para la fecha actual.'}
              </p>

              {events.length > 0 && (
                <div className="mt-4 space-y-2">
                  {events.slice(0, 4).map(({ booking, amenity }) => (
                    <div
                      key={booking.id}
                      className="rounded-2xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs flex items-center justify-between"
                    >
                      <span className="font-bold text-slate-800">{amenity.name}</span>
                      <span className="font-semibold text-slate-500 inline-flex items-center gap-1">
                        <Clock size={13} className="text-blue-600" />
                        {booking.startTime} – {booking.endTime}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
              <span>{new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
              <span className="font-semibold text-slate-600">Al corriente</span>
            </div>
          </Card>
        </div>
      </section>
    </AppShell>
  );
}
