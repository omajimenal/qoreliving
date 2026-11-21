import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowUpRight, CalendarDays, CheckCircle2, Clock, QrCode, Sparkles, Users } from 'lucide-react';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { amenityBookings, amenities, units, userAssignments, users } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { hasCapability } from '@/shared/lib/authorization';
import { getClusterTodayStr } from '@/shared/lib/timezone';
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

  const today = getClusterTodayStr();
  let events: Array<{
    booking: { id: string; startTime: string; endTime: string };
    amenity: { name: string };
    unit?: { unitNumber: string } | null;
    user?: { firstName: string; lastName: string } | null;
  }> = [];
  let amenityMetric = [{ count: 3 }];

  try {
    const results = await Promise.all([
      db
        .select({
          booking: amenityBookings,
          amenity: amenities,
          unit: units,
          user: users,
        })
        .from(amenityBookings)
        .innerJoin(amenities, eq(amenities.id, amenityBookings.amenityId))
        .leftJoin(units, eq(units.id, amenityBookings.unitId))
        .leftJoin(
          userAssignments,
          and(
            eq(userAssignments.unitId, units.id),
            inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT'])
          )
        )
        .leftJoin(users, eq(users.id, userAssignments.userId))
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
  const canManageFinance = hasCapability(context.role, 'finance.manage');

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
          {canManageFinance ? (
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
                  Finanzas
                </p>
                <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
                  Panel Financiero
                </p>
              </div>
            </Link>
          ) : (
            <div
              className="rounded-2xl sm:rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm flex flex-col justify-between aspect-square sm:aspect-auto sm:min-h-[110px]"
              title="Verificación de solvencia automática"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <CheckCircle2 size={18} />
                </span>
                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                  Activa
                </Badge>
              </div>
              <div className="mt-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Solvencia
                </p>
                <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
                  Filtro Automático
                </p>
              </div>
            </div>
          )}
        </div>

        {/* AGENDA DEL DÍA (SI EXISTEN EVENTOS HOY) */}
        {events.length > 0 && (
          <div id="agenda-hoy" className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays size={18} className="text-blue-600" />
                <h2 className="text-base font-bold text-slate-900">Reservaciones Confirmadas para Hoy</h2>
              </div>
              <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700 text-xs font-bold">
                {events.length} evento{events.length === 1 ? '' : 's'}
              </Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {events.map(({ booking, amenity, unit, user }) => (
                <div
                  key={booking.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 text-xs flex items-center justify-between"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="font-bold text-slate-800">{amenity.name}</span>
                    <span className="text-[11px] text-slate-500">
                      {unit ? `Unidad ${unit.unitNumber}` : 'Sin unidad'}
                      {user ? ` · ${user.firstName} ${user.lastName}` : ''}
                    </span>
                  </div>
                  <span className="font-semibold text-slate-500 inline-flex items-center gap-1">
                    <Clock size={13} className="text-blue-600" />
                    {booking.startTime} – {booking.endTime}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </AppShell>
  );
}
