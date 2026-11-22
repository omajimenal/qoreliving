import Link from 'next/link';
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { AlertTriangle, ChevronRight, Package, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { db } from '@/shared/db/client';
import {
  amenityBookings,
  announcements,
  clusters,
  developments,
  notifications,
  parcels,
  supportTickets,
  units,
} from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { getClusterTodayStr } from '@/shared/lib/timezone';
import { ensureCurrentMonthInvoiceForUnit } from '@/modules/finance/billing-service';
import { generateResidentDynamicQR } from '@/modules/access-control/qr';
import { QuickAccessHero } from '@/modules/residents/portal/quick-access-hero';
import { ResidentAnnouncements, type ResidentAnnouncement } from '@/modules/residents/portal/announcements';
import { FinanceSummaryCard } from '@/modules/residents/portal/finance-summary-card';

export const dynamic = 'force-dynamic';

export default async function ResidentHomePage() {
  const context = await getCurrentClusterContext('resident');
  const { featureFlags } = context;
  const today = getClusterTodayStr();

  let clusterRow: Array<{ cluster: { id: string; name: string }; development: { locationCity: string } }> = [
    {
      cluster: { id: context.clusterId, name: 'Senderos Mz 18 Lt 1' },
      development: { locationCity: 'Tecámac' },
    },
  ];
  let unitRow: Array<{ id: string; unitNumber: string; currentBalance: string; solvencyStatus: 'SOLVENT' | 'DELINQUENT' }> = [
    {
      id: context.unitId ?? '10000000-0000-4000-8000-000000000011',
      unitNumber: 'Casa 01',
      currentBalance: '0.00',
      solvencyStatus: 'SOLVENT',
    },
  ];
  let activeBookingsCount = 0;
  let openTicketsCount = 0;
  let pendingParcelsCount = 0;

  if (context.unitId) {
    try {
      await ensureCurrentMonthInvoiceForUnit(context.unitId, context.clusterId);

      const results = await Promise.all([
        db
          .select({ cluster: clusters, development: developments })
          .from(clusters)
          .innerJoin(developments, eq(developments.id, clusters.developmentId))
          .where(eq(clusters.id, context.clusterId))
          .limit(1),
        db
          .select()
          .from(units)
          .where(and(eq(units.id, context.unitId), eq(units.clusterId, context.clusterId)))
          .limit(1),
        featureFlags.has_amenities && featureFlags.amenities_booking_system
          ? db
              .select({ count: sql<number>`count(*)::int` })
              .from(amenityBookings)
              .where(
                and(
                  eq(amenityBookings.unitId, context.unitId),
                  gte(amenityBookings.bookingDate, today),
                  inArray(amenityBookings.status, ['PENDING_APPROVAL', 'CONFIRMED'])
                )
              )
          : Promise.resolve([{ count: 0 }]),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(supportTickets)
          .where(
            and(
              eq(supportTickets.unitId, context.unitId),
              inArray(supportTickets.status, ['OPEN', 'IN_PROGRESS'])
            )
          ),
        featureFlags.has_parcel_management
          ? db
              .select({ count: sql<number>`count(*)::int` })
              .from(parcels)
              .where(
                and(
                  eq(parcels.unitId, context.unitId),
                  inArray(parcels.status, ['IN_GUARD_BOOTH', 'IN_VAULT'])
                )
              )
          : Promise.resolve([{ count: 0 }]),
      ]);

      if (results[0].length > 0) clusterRow = results[0];
      if (results[1].length > 0) unitRow = results[1];
      activeBookingsCount = Number(results[2][0]?.count ?? 0);
      openTicketsCount = Number(results[3][0]?.count ?? 0);
      pendingParcelsCount = Number(results[4][0]?.count ?? 0);
    } catch (err) {
      console.warn('Advertencia DB al cargar métricas de residente (usando valores por defecto):', err);
    }
  }

  const cluster = clusterRow[0];
  const unit = unitRow[0];
  const balance = Number(unit?.currentBalance ?? 0);
  const isSolvent = unit?.solvencyStatus === 'SOLVENT';

  let carnetToken = '';
  let unreadAnnouncements: ResidentAnnouncement[] = [];
  if (context.unitId) {
    try {
      carnetToken = await generateResidentDynamicQR(context.unitId, context.userId);
    } catch (err) {
      console.warn('Advertencia al generar carnet QR del dashboard:', err);
    }
    try {
      const rows = await db
        .select({
          id: notifications.id,
          title: notifications.title,
          message: notifications.message,
          actionUrl: notifications.actionUrl,
          category: notifications.category,
          createdAt: notifications.createdAt,
          priority: announcements.priority,
        })
        .from(notifications)
        .leftJoin(announcements, eq(announcements.id, notifications.announcementId))
        .where(and(eq(notifications.userId, context.userId), eq(notifications.isRead, false)))
        .orderBy(desc(notifications.createdAt))
        .limit(5);
      unreadAnnouncements = rows.map((row) => ({
        id: row.id,
        title: row.title,
        message: row.message,
        actionUrl: row.actionUrl,
        category: row.category,
        createdAt: row.createdAt ? row.createdAt.toISOString() : null,
        urgent: row.priority === 'URGENT' || row.priority === 'HIGH',
      }));
    } catch (err) {
      console.warn('Advertencia DB al cargar comunicados del residente:', err);
    }
  }

  const cards = [
    {
      href: '/residente/amenidades',
      shortLabel: 'Amenidades',
      label: 'Amenidades y Eventos',
      description: 'Reserva la Casa Club, asadores o áreas comunes.',
      metricMobile: activeBookingsCount > 0 ? `${activeBookingsCount} activa${activeBookingsCount === 1 ? '' : 's'}` : 'Disponibles',
      metric:
        activeBookingsCount > 0
          ? `${activeBookingsCount} reserva${activeBookingsCount === 1 ? '' : 's'} activa${activeBookingsCount === 1 ? '' : 's'}`
          : 'Consultar disponibilidad',
      metricTone: 'text-purple-700 dark:text-purple-400',
      icon: Sparkles,
      tone: 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-white/60 dark:border-white/10',
    },
    {
      href: '/residente/incidencias',
      shortLabel: 'Atención',
      label: 'Atención y Reportes',
      description: 'Reporta incidencias, quejas o sugerencias a la administración.',
      metricMobile: openTicketsCount > 0 ? `${openTicketsCount} abierta${openTicketsCount === 1 ? '' : 's'}` : '0 pendientes',
      metric:
        openTicketsCount > 0
          ? `${openTicketsCount} reporte${openTicketsCount === 1 ? '' : 's'} abierto${openTicketsCount === 1 ? '' : 's'}`
          : '0 reportes abiertos',
      metricTone: openTicketsCount > 0 ? 'text-amber-700 dark:text-amber-400 font-bold' : 'text-slate-600 dark:text-slate-400',
      icon: AlertTriangle,
      tone: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-white/60 dark:border-white/10',
    },
  ];

  return (
    <section className="mx-auto max-w-5xl space-y-4 md:space-y-6 pb-12">
      {/* CABECERA HOMOLOGADA AL ESTILO HALLMARK & iOS */}
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between px-1">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 liquid-glass-subtle border border-emerald-500/20 text-[11px] font-bold uppercase tracking-[0.2em] text-[#00875a] dark:text-emerald-400">
            <span>QoreLiving</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span>Portal Residente</span>
          </div>
          <h1 className="mt-2 text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {unit?.unitNumber || 'Mi Vivienda'}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs md:text-sm text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-200">{cluster?.cluster.name || 'Senderos Mz 18 Lt 1'}</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span>{cluster?.development.locationCity || 'Tecámac'}</span>
            <span className="hidden md:inline text-slate-300 dark:text-slate-600">·</span>
            {isSolvent ? (
              <Badge
                variant="outline"
                className="hidden md:inline-flex border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-bold text-[11px] md:text-xs px-3 py-0.5 liquid-pill"
              >
                ● Al corriente
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="hidden md:inline-flex border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 font-bold text-[11px] md:text-xs px-3 py-0.5 liquid-pill"
              >
                ● Adeudo (${balance.toLocaleString('es-MX', { minimumFractionDigits: 2 })})
              </Badge>
            )}
          </div>
        </div>
      </header>

      {/* HERO DE ACCESO RÁPIDO */}
      {context.unitId && carnetToken && (
        <QuickAccessHero
          unitId={context.unitId}
          userId={context.userId}
          residentName={context.displayName}
          unitNumber={unit?.unitNumber ?? 'Mi Vivienda'}
          clusterName={cluster?.cluster.name ?? ''}
          isSolvent={isSolvent}
          currentBalance={balance.toFixed(2)}
          initialToken={carnetToken}
        />
      )}

      {/* COMUNICADOS Y AVISOS */}
      <ResidentAnnouncements items={unreadAnnouncements} />

      {/* SITUACIÓN FINANCIERA */}
      <FinanceSummaryCard balance={balance} isSolvent={isSolvent} />

      {/* AVISO DE PAQUETERÍA EN CASETA (SI APLICA) */}
      {pendingParcelsCount > 0 && (
        <Link href="/residente/paquetes" className="block active:scale-[0.99] transition-transform">
          <div className="flex items-center justify-between rounded-[2rem] border border-amber-300/60 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/40 p-4 md:p-5 shadow-sm transition hover:border-amber-400 liquid-glass-subtle">
            <div className="flex items-center gap-3.5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-500/15 border border-amber-400/30 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 shadow-xs">
                <Package size={22} />
              </span>
              <div>
                <p className="text-sm font-bold text-amber-950 dark:text-amber-200">Paquetería en Caseta</p>
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  Tienes {pendingParcelsCount} paquete{pendingParcelsCount === 1 ? '' : 's'} por recoger en el módulo de vigilancia.
                </p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
          </div>
        </Link>
      )}

      {/* SERVICIOS ADICIONALES (WIDGETS iOS) */}
      <div className="grid grid-cols-2 md:grid-cols-2 gap-3 md:gap-5">
        {cards.map(({ href, shortLabel, label, description, metricMobile, metric, metricTone, icon: Icon, tone }) => (
          <Link
            href={href as never}
            key={label}
            className="group flex flex-col items-center text-center p-4 md:items-start md:text-left md:p-6 md:justify-between min-h-[148px] md:min-h-[164px] rounded-[2rem] liquid-glass dark:border-white/10 transition-all hover:scale-[1.01] hover:shadow-lg active:scale-[0.98]"
          >
            <div className="flex flex-col items-center md:items-start w-full">
              {/* BURBUJA DE ÍCONO */}
              <span className={`grid h-12 w-12 place-items-center rounded-2xl ${tone} mb-2 md:mb-3 shrink-0 shadow-xs border`}>
                <Icon size={22} strokeWidth={1.8} />
              </span>

              {/* TÍTULO CORTO EN MÓVIL / COMPLETO EN DESKTOP */}
              <h2 className="mt-1 md:mt-2 text-sm md:text-lg font-bold text-slate-900 dark:text-white transition-colors group-hover:text-blue-700 dark:group-hover:text-sky-400 line-clamp-1 md:line-clamp-none">
                <span className="md:hidden">{shortLabel}</span>
                <span className="hidden md:inline">{label}</span>
              </h2>

              {/* DESCRIPCIÓN LARGA (OCULTA EN MÓVIL) */}
              <p className="hidden md:block mt-1 text-xs md:text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                {description}
              </p>
            </div>

            {/* MÉTRICA O ESTATUS AL PIE */}
            <div className="w-full mt-auto pt-2 md:pt-3 md:border-t md:border-slate-200/50 dark:md:border-white/10 flex items-center justify-center md:justify-between">
              <span className={`text-[11px] md:text-xs font-semibold ${metricTone}`}>
                <span className="md:hidden">{metricMobile}</span>
                <span className="hidden md:inline">{metric}</span>
              </span>
              <ChevronRight className="hidden md:block h-4 w-4 text-slate-400 dark:text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600 dark:group-hover:text-sky-400" />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
