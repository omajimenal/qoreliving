import Link from 'next/link';
import { and, asc, eq, gte, inArray, sql } from 'drizzle-orm';
import { AlertTriangle, ChevronRight, Package, QrCode, Sparkles, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { db } from '@/shared/db/client';
import {
  amenityBookings,
  clusters,
  developments,
  parcels,
  supportTickets,
  units,
} from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';

export const dynamic = 'force-dynamic';

export default async function ResidentHomePage() {
  const context = await getCurrentClusterContext('resident');
  const { featureFlags } = context;
  const today = new Date().toISOString().slice(0, 10);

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
  const isSolvent = unit?.solvencyStatus === 'SOLVENT' && balance <= 0;

  const cards = [
    {
      href: '/residente/qr',
      shortLabel: 'Pases QR',
      label: 'Pases de Acceso QR',
      description: 'Genera accesos rápidos para visitas y proveedores.',
      metricMobile: 'Acceso activo',
      metric: 'Acceso rápido disponible',
      metricTone: 'text-blue-700',
      icon: QrCode,
      tone: 'bg-blue-50 text-blue-700',
    },
    {
      href: '/residente/finanzas',
      shortLabel: 'Finanzas',
      label: 'Estado de Cuenta y Cuotas',
      description: 'Historial de pagos, cuotas de mantenimiento y recibos oficiales.',
      metricMobile: balance > 0 ? `$${balance.toLocaleString('es-MX', { minimumFractionDigits: 2 })}` : 'Al corriente',
      metric: balance > 0
        ? `$${balance.toLocaleString('es-MX', { minimumFractionDigits: 2 })} pendiente`
        : 'Al corriente',
      metricTone: balance > 0 ? 'text-amber-700 font-bold' : 'text-emerald-700 font-bold',
      icon: Wallet,
      tone: 'bg-emerald-50 text-emerald-700',
    },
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
      metricTone: 'text-purple-700',
      icon: Sparkles,
      tone: 'bg-purple-50 text-purple-700',
    },
    {
      href: '/residente/incidencias',
      shortLabel: 'Incidencias',
      label: 'Incidencias y Reportes',
      description: 'Reporta fallas, fugas o solicita soporte en tu privada.',
      metricMobile: openTicketsCount > 0 ? `${openTicketsCount} abierta${openTicketsCount === 1 ? '' : 's'}` : '0 pendientes',
      metric:
        openTicketsCount > 0
          ? `${openTicketsCount} reporte${openTicketsCount === 1 ? '' : 's'} abierto${openTicketsCount === 1 ? '' : 's'}`
          : '0 reportes abiertos',
      metricTone: openTicketsCount > 0 ? 'text-amber-700 font-bold' : 'text-slate-600',
      icon: AlertTriangle,
      tone: 'bg-amber-50 text-amber-700',
    },
  ];

  return (
    <section className="mx-auto max-w-5xl space-y-4 md:space-y-6 pb-12">
      {/* CABECERA HOMOLOGADA AL ESTILO HALLMARK */}
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700/80">
            QoreLiving · Portal Residente
          </p>
          <h1 className="mt-1 text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900">
            {unit?.unitNumber || 'Mi Vivienda'}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs md:text-sm text-slate-500">
            <span className="font-medium text-slate-700">{cluster?.cluster.name || 'Senderos Mz 18 Lt 1'}</span>
            <span>·</span>
            <span>{cluster?.development.locationCity || 'Tecámac'}</span>
            <span>·</span>
            {isSolvent ? (
              <Badge
                variant="outline"
                className="border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold text-[11px] md:text-xs px-2.5 py-0.5"
              >
                Al corriente
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="border-rose-200 bg-rose-50 text-rose-700 font-semibold text-[11px] md:text-xs px-2.5 py-0.5"
              >
                Adeudo (${balance.toLocaleString('es-MX', { minimumFractionDigits: 2 })})
              </Badge>
            )}
          </div>
        </div>
      </header>

      {/* AVISO DE PAQUETERÍA EN CASETA (SI APLICA) */}
      {pendingParcelsCount > 0 && (
        <Link href="/residente/paquetes" className="block">
          <div className="flex items-center justify-between rounded-2xl border border-amber-200/90 bg-amber-50/80 p-3.5 md:p-4 shadow-sm transition hover:border-amber-300">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
                <Package size={20} />
              </span>
              <div>
                <p className="text-xs md:text-sm font-bold text-amber-900">Paquetería en Caseta</p>
                <p className="text-[11px] md:text-xs text-amber-700">
                  Tienes {pendingParcelsCount} paquete{pendingParcelsCount === 1 ? '' : 's'} por recoger en el módulo de vigilancia.
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 md:h-5 md:w-5 shrink-0 text-amber-600" />
          </div>
        </Link>
      )}

      {/* GRID 2x2 HÍBRIDO (TILES COMPACTOS EN MÓVIL, CARDS COMPLETAS EN DESKTOP) */}
      <div className="grid grid-cols-2 md:grid-cols-2 gap-3 md:gap-6">
        {cards.map(({ href, shortLabel, label, description, metricMobile, metric, metricTone, icon: Icon, tone }) => (
          <Link
            href={href as never}
            key={label}
            className="group flex flex-col items-center text-center p-4 md:items-start md:text-left md:p-6 md:justify-between min-h-[140px] md:min-h-[160px] rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all hover:border-blue-500/40 hover:shadow-md active:scale-95 md:active:scale-100"
          >
            <div className="flex flex-col items-center md:items-start w-full">
              {/* BURBUJA DE ÍCONO */}
              <span className={`grid h-12 w-12 place-items-center rounded-2xl ${tone} mb-1 md:mb-3 shrink-0`}>
                <Icon size={22} strokeWidth={1.8} />
              </span>

              {/* TÍTULO CORTO EN MÓVIL / COMPLETO EN DESKTOP */}
              <h2 className="mt-1 md:mt-2 text-sm md:text-lg font-bold text-slate-900 transition-colors group-hover:text-blue-700 line-clamp-1 md:line-clamp-none">
                <span className="md:hidden">{shortLabel}</span>
                <span className="hidden md:inline">{label}</span>
              </h2>

              {/* DESCRIPCIÓN LARGA (OCULTA EN MÓVIL) */}
              <p className="hidden md:block mt-1 text-sm leading-relaxed text-slate-500">
                {description}
              </p>
            </div>

            {/* MÉTRICA O ESTATUS AL PIE */}
            <div className="w-full mt-auto pt-1 md:pt-3 md:border-t md:border-slate-100 flex items-center justify-center md:justify-between">
              <span className={`text-[11px] md:text-xs font-medium md:font-semibold ${metricTone}`}>
                <span className="md:hidden">{metricMobile}</span>
                <span className="hidden md:inline">{metric}</span>
              </span>
              <ChevronRight className="hidden md:block h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600" />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
