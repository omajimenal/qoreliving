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
        <header className="liquid-glass-elevated rounded-[2.25rem] p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 dark:bg-emerald-500/20">
                Amenidades & Casa Club
              </span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Centro de Amenidades y Alberca
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Valida accesos en tiempo real y supervisa las reservaciones confirmadas para hoy.
            </p>
          </div>

          <Link
            href="/clubhouse/scanner"
            className="liquid-pill inline-flex min-h-[48px] items-center justify-center gap-2 bg-emerald-600 px-6 py-3 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition active:scale-[0.99]"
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
            className="group liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between aspect-square sm:aspect-auto sm:min-h-[125px] hover:border-emerald-500/40 dark:hover:border-emerald-500/40 hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer"
            title="Abrir Escáner QR"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 transition-transform group-hover:scale-105">
                <QrCode size={20} />
              </span>
              <ArrowUpRight size={14} className="text-slate-300 dark:text-slate-600 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors" />
            </div>
            <div className="mt-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors">
                Escáner QR
              </p>
              <p className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                Cámara Lista
              </p>
            </div>
          </Link>

          {/* 2. Acceso a Reservas Hoy */}
          <a
            href="#agenda-hoy"
            className="group liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between aspect-square sm:aspect-auto sm:min-h-[125px] hover:border-blue-500/40 dark:hover:border-blue-500/40 hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer"
            title="Ver agenda de hoy"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-700 dark:text-blue-400 transition-transform group-hover:scale-105">
                <CalendarDays size={20} />
              </span>
              <ArrowUpRight size={14} className="text-slate-300 dark:text-slate-600 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
            </div>
            <div className="mt-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 group-hover:text-blue-700 dark:group-hover:text-blue-300 transition-colors">
                Reservas Hoy
              </p>
              <p className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                {events.length} confirmada{events.length === 1 ? '' : 's'}
              </p>
            </div>
          </a>

          {/* 3. Acceso a Catálogo de Amenidades */}
          <Link
            href="/admin/amenidades"
            className="group liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between aspect-square sm:aspect-auto sm:min-h-[125px] hover:border-indigo-500/40 dark:hover:border-indigo-500/40 hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer"
            title="Administrar catálogo de amenidades"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 transition-transform group-hover:scale-105">
                <Sparkles size={20} />
              </span>
              <ArrowUpRight size={14} className="text-slate-300 dark:text-slate-600 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors" />
            </div>
            <div className="mt-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 group-hover:text-indigo-700 dark:group-hover:text-indigo-300 transition-colors">
                Amenidades
              </p>
              <p className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                {totalActiveAmenities} activas
              </p>
            </div>
          </Link>

          {/* 4. Acceso a Solvencia y Finanzas */}
          {canManageFinance ? (
            <Link
              href="/admin/finanzas"
              className="group liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between aspect-square sm:aspect-auto sm:min-h-[125px] hover:border-amber-500/40 dark:hover:border-amber-500/40 hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer"
              title="Ver solvencia y finanzas del clúster"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-700 dark:text-amber-400 transition-transform group-hover:scale-105">
                  <CheckCircle2 size={20} />
                </span>
                <ArrowUpRight size={14} className="text-slate-300 dark:text-slate-600 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors" />
              </div>
              <div className="mt-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
                  Finanzas
                </p>
                <p className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                  Panel Financiero
                </p>
              </div>
            </Link>
          ) : (
            <div
              className="liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between aspect-square sm:aspect-auto sm:min-h-[125px]"
              title="Verificación de solvencia automática"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 size={20} />
                </span>
                <span className="liquid-pill bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5">
                  Activa
                </span>
              </div>
              <div className="mt-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Solvencia
                </p>
                <p className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                  Filtro Automático
                </p>
              </div>
            </div>
          )}
        </div>

        {/* AGENDA DEL DÍA (SI EXISTEN EVENTOS HOY) */}
        {events.length > 0 && (
          <div id="agenda-hoy" className="liquid-glass rounded-[2.25rem] p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <CalendarDays size={18} />
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Reservaciones Confirmadas para Hoy</h2>
              </div>
              <span className="liquid-pill bg-blue-500/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 text-xs font-bold px-3 py-1">
                {events.length} evento{events.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {events.map(({ booking, amenity, unit, user }) => (
                <div
                  key={booking.id}
                  className="liquid-glass-subtle rounded-2xl p-4 text-xs flex items-center justify-between gap-3"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-bold text-slate-800 dark:text-slate-100 truncate">{amenity.name}</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {unit ? `Unidad ${unit.unitNumber}` : 'Sin unidad'}
                      {user ? ` · ${user.firstName} ${user.lastName}` : ''}
                    </span>
                  </div>
                  <span className="font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5 shrink-0 bg-white/60 dark:bg-white/10 px-2.5 py-1 rounded-xl">
                    <Clock size={13} className="text-blue-600 dark:text-blue-400" />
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
