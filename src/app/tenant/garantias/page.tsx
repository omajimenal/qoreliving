import { redirect } from 'next/navigation';
import { getWarrantyTickets } from '@/modules/tickets/actions';
import { WarrantyConsole } from '@/modules/tickets/warranty-console';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AppShell } from '@/shared/components/AppShell';

export const dynamic = 'force-dynamic';

export default async function TenantWarrantyPage() {
  const context = await getCurrentClusterContext('protected');
  if (!['TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) redirect('/login?error=forbidden');
  let rows: Awaited<ReturnType<typeof getWarrantyTickets>> = [];
  try {
    rows = await getWarrantyTickets(context.tenantId);
  } catch (err) {
    console.warn('Advertencia al consultar garantías de obra:', err);
  }
  const tickets = rows.map(({ ticket, unit, cluster, resident }) => ({ id: ticket.id, folio: ticket.officialWarrantyFolio, title: ticket.title, description: ticket.description, priority: ticket.priority, status: ticket.status, unitNumber: unit.unitNumber, clusterName: cluster.name, residentName: `${resident.firstName} ${resident.lastName}`, technicianNotes: ticket.technicianNotes, createdAt: ticket.createdAt.toISOString(), updatedAt: ticket.updatedAt.toISOString() }));
  const open = tickets.filter((ticket) => ticket.status !== 'CLOSED').length;
  const averageHours = tickets.length ? Math.round(tickets.reduce((sum, ticket) => sum + (new Date(ticket.updatedAt).getTime() - new Date(ticket.createdAt).getTime()) / 3_600_000, 0) / tickets.length) : 0;
  return <AppShell context={context}><main className="mx-auto max-w-7xl"><p className="text-sm font-semibold uppercase tracking-[0.25em] text-amber-400">SADASI · Postventa</p><h1 className="mt-2 text-3xl font-bold">Garantías de obra</h1><p className="mt-2 text-slate-400">Consola de folios estructurales de todas las manzanas y lotes.</p><div className="mt-6 grid gap-4 sm:grid-cols-3"><div className="rounded-2xl border border-slate-700 bg-slate-900 p-5"><p className="text-sm text-slate-400">Folios totales</p><p className="mt-2 text-3xl font-bold">{tickets.length}</p></div><div className="rounded-2xl border border-slate-700 bg-slate-900 p-5"><p className="text-sm text-slate-400">Pendientes</p><p className="mt-2 text-3xl font-bold text-amber-300">{open}</p></div><div className="rounded-2xl border border-slate-700 bg-slate-900 p-5"><p className="text-sm text-slate-400">Tiempo medio de seguimiento</p><p className="mt-2 text-3xl font-bold">{averageHours} h</p><p className="text-xs text-slate-500">Desde creación hasta última actualización</p></div></div><div className="mt-8"><WarrantyConsole tickets={tickets} adminId={context.userId} /></div></main></AppShell>;
}
