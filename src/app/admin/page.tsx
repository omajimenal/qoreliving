import Link from 'next/link';
import { AlertTriangle, CalendarDays, Home, Wallet } from 'lucide-react';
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

  const cards = [
    {
      href: '/admin/residentes',
      label: 'Padrón de Habitantes y Casas',
      description: 'Expedientes de dueños, teléfonos, adeudos y datos editables.',
      metric: `${Number(unitCount[0]?.count ?? 5)} viviendas en padrón`,
      icon: Home,
      tone: 'text-blue-300 bg-blue-400/10',
    },
    {
      href: '/admin/amenidades',
      label: 'Amenidades y Convocatorias',
      description: 'Revisa solicitudes pendientes y agenda comunitaria.',
      metric: `${Number(bookingMetrics[0]?.count ?? 0)} solicitudes pendientes`,
      icon: CalendarDays,
      tone: 'text-violet-300 bg-violet-400/10',
    },
    {
      href: '/admin/incidencias',
      label: 'Incidencias y Reportes',
      description: 'Seguimiento de desperfectos de áreas comunes.',
      metric: `${Number(ticketMetrics[0]?.count ?? 0)} tickets activos`,
      icon: AlertTriangle,
      tone: 'text-amber-300 bg-amber-400/10',
    },
    {
      href: '/admin/finanzas',
      label: 'Finanzas y Cobranza',
      description: 'Cuotas, morosidad y pagos manuales auditados.',
      metric: `${Number(invoiceMetrics[0]?.paid ?? 0)} pagadas · ${Number(invoiceMetrics[0]?.overdue ?? 0)} por cobrar`,
      icon: Wallet,
      tone: 'text-emerald-300 bg-emerald-400/10',
    },
  ];

  return (
    <section>
      <header className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-sky-400">
          QoreLiving · Administración local
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight">Centro de operación</h2>
        <p className="mt-2 text-slate-400">
          Resumen en tiempo real de {context.assignedClusters[0]?.name ?? 'tu privada'}.
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map(({ href, label, description, metric, icon: Icon, tone }) => (
          <Link
            href={href as never}
            key={label}
            className="group rounded-2xl border border-slate-800 bg-slate-900 p-6 transition-all duration-150 hover:-translate-y-0.5 hover:border-sky-500/40"
          >
            <span className={`grid h-12 w-12 place-items-center rounded-2xl ${tone}`}>
              <Icon size={23} />
            </span>
            <h3 className="mt-5 text-lg font-bold group-hover:text-sky-300">{label}</h3>
            <p className="mt-2 text-sm text-slate-400">{description}</p>
            <p className="mt-5 text-sm font-semibold text-slate-200">{metric}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
