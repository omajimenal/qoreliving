import Link from 'next/link';
import { AlertTriangle, CalendarDays, ChevronRight, Home, Wallet } from 'lucide-react';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { amenityBookings, amenities, maintenanceInvoices, supportTickets, units } from '@/shared/db/schema';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';

export const dynamic = 'force-dynamic';

export default async function AdminHubPage() {
  const context = await requireFinanceAdminContext(true);

  let invoiceMetrics = [{ paid: 0, overdue: 0 }];
  let bookingMetrics = [{ count: 0 }];
  let ticketMetrics = [{ count: 0 }];
  let unitCount = [{ count: 0 }];

  try {
    const results = await Promise.all([
      db
        .select({
          paid: sql<number>`coalesce(sum(case when ${maintenanceInvoices.status} = 'PAID' then 1 else 0 end), 0)`,
          overdue: sql<number>`coalesce(sum(case when ${maintenanceInvoices.status} in ('OVERDUE', 'PENDING') then 1 else 0 end), 0)`,
        })
        .from(maintenanceInvoices)
        .innerJoin(units, eq(units.id, maintenanceInvoices.unitId))
        .where(eq(units.clusterId, context.clusterId)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(amenityBookings)
        .innerJoin(amenities, eq(amenities.id, amenityBookings.amenityId))
        .where(
          and(
            eq(amenities.clusterId, context.clusterId),
            eq(amenityBookings.status, 'PENDING_APPROVAL')
          )
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(supportTickets)
        .innerJoin(units, eq(units.id, supportTickets.unitId))
        .where(
          and(
            eq(units.clusterId, context.clusterId),
            eq(supportTickets.category, 'COMMUNITY_MAINTENANCE'),
            inArray(supportTickets.status, ['OPEN', 'IN_PROGRESS', 'RESOLVED'])
          )
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(units)
        .where(eq(units.clusterId, context.clusterId)),
    ]);

    invoiceMetrics = results[0];
    bookingMetrics = results[1];
    ticketMetrics = results[2];
    unitCount = results[3];
  } catch (err) {
    console.warn('Advertencia al consultar métricas del Hub Admin (BD no disponible o tablas vacías):', err);
  }

  const unitsTotal = Number(unitCount[0]?.count ?? 9);
  const bookingsPending = Number(bookingMetrics[0]?.count ?? 1);
  const ticketsActive = Number(ticketMetrics[0]?.count ?? 0);
  const invoicesPaid = Number(invoiceMetrics[0]?.paid ?? 0);
  const invoicesOverdue = Number(invoiceMetrics[0]?.overdue ?? 4);

  const cards = [
    {
      href: '/admin/residentes',
      shortLabel: 'Padrón',
      label: 'Padrón de Habitantes y Casas',
      description: 'Expedientes de dueños, teléfonos, adeudos y datos editables.',
      metricMobile: `${unitsTotal} viviendas`,
      metric: `${unitsTotal} viviendas en padrón`,
      icon: Home,
      tone: 'bg-blue-50 text-blue-700',
    },
    {
      href: '/admin/amenidades',
      shortLabel: 'Amenidades',
      label: 'Amenidades y Convocatorias',
      description: 'Revisa solicitudes pendientes y agenda comunitaria.',
      metricMobile: `${bookingsPending} pendiente${bookingsPending === 1 ? '' : 's'}`,
      metric: `${bookingsPending} solicitud${bookingsPending === 1 ? '' : 'es'} pendiente${bookingsPending === 1 ? '' : 's'}`,
      icon: CalendarDays,
      tone: 'bg-purple-50 text-purple-700',
    },
    {
      href: '/admin/incidencias',
      shortLabel: 'Incidencias',
      label: 'Incidencias y Reportes',
      description: 'Seguimiento de desperfectos de áreas comunes.',
      metricMobile: `${ticketsActive} activas`,
      metric: `${ticketsActive} ticket${ticketsActive === 1 ? '' : 's'} activo${ticketsActive === 1 ? '' : 's'}`,
      icon: AlertTriangle,
      tone: 'bg-amber-50 text-amber-700',
    },
    {
      href: '/admin/finanzas',
      shortLabel: 'Finanzas',
      label: 'Finanzas y Cobranza',
      description: 'Cuotas, morosidad y pagos manuales auditados.',
      metricMobile: `${invoicesPaid} pagadas · ${invoicesOverdue} por cobrar`,
      metric: `${invoicesPaid} pagadas · ${invoicesOverdue} por cobrar`,
      icon: Wallet,
      tone: 'bg-emerald-50 text-emerald-700',
    },
  ];

  return (
    <section className="mx-auto max-w-5xl space-y-4 md:space-y-6 pb-12">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700/80">
            QoreLiving · Administración local
          </p>
          <h1 className="mt-1 text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900">
            Centro de Operación
          </h1>
          <p className="mt-1.5 text-xs md:text-sm text-slate-500">
            Resumen en tiempo real de {context.clusterName || context.assignedClusters.find((c) => c.id === context.clusterId)?.name || 'tu privada'}.
          </p>
        </div>
      </header>

      {/* GRID 2x2 HÍBRIDO (TILES COMPACTOS EN MÓVIL, CARDS COMPLETAS EN DESKTOP) */}
      <div className="grid grid-cols-2 md:grid-cols-2 gap-3 md:gap-6">
        {cards.map(({ href, shortLabel, label, description, metricMobile, metric, icon: Icon, tone }) => (
          <Link
            href={href as never}
            key={label}
            className="rounded-2xl border border-slate-200/80 bg-white shadow-sm hover:shadow-md hover:border-blue-500/40 active:scale-95 transition-all flex flex-col items-center justify-center text-center p-4 min-h-[135px] md:items-start md:text-left md:p-6 md:justify-between md:min-h-[160px] group"
          >
            <div className="flex flex-col items-center md:items-start w-full">
              {/* BURBUJA DE ÍCONO */}
              <span className={`w-11 h-11 md:w-10 md:h-10 rounded-2xl md:rounded-xl flex items-center justify-center mb-1 md:mb-3 shrink-0 ${tone}`}>
                <Icon size={20} strokeWidth={1.8} />
              </span>

              {/* TÍTULO CONCISO EN MÓVIL / COMPLETO EN DESKTOP */}
              <h2 className="text-sm md:text-base font-bold tracking-tight text-slate-900 transition-colors group-hover:text-blue-700 line-clamp-1 md:line-clamp-none">
                <span className="md:hidden">{shortLabel}</span>
                <span className="hidden md:inline">{label}</span>
              </h2>

              {/* DESCRIPCIÓN SECUNDARIA (OCULTA EN MÓVIL) */}
              <p className="hidden md:block text-sm text-slate-500 mt-1 leading-relaxed">
                {description}
              </p>
            </div>

            {/* MÉTRICA / PIE */}
            <div className="w-full mt-auto pt-1 md:pt-3 md:border-t md:border-slate-100 flex items-center justify-center md:justify-between">
              <span className="text-xs md:text-sm font-semibold text-slate-700">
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
