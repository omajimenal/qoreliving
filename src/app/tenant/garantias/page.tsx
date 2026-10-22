import { redirect } from 'next/navigation';
import { AlertCircle, Clock, ShieldCheck } from 'lucide-react';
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
  const tickets = rows.map(({ ticket, unit, cluster, resident }) => ({
    id: ticket.id,
    folio: ticket.officialWarrantyFolio,
    title: ticket.title,
    description: ticket.description,
    priority: ticket.priority,
    status: ticket.status,
    unitNumber: unit.unitNumber,
    clusterName: cluster.name,
    residentName: `${resident.firstName} ${resident.lastName}`,
    technicianNotes: ticket.technicianNotes,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
  }));
  const open = tickets.filter((ticket) => ticket.status !== 'CLOSED').length;
  const averageHours = tickets.length
    ? Math.round(
        tickets.reduce(
          (sum, ticket) => sum + (new Date(ticket.updatedAt).getTime() - new Date(ticket.createdAt).getTime()) / 3_600_000,
          0
        ) / tickets.length
      )
    : 0;

  return (
    <AppShell context={context}>
      <main className="mx-auto max-w-7xl pb-16">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">SADASI · Postventa</p>
          <h1 className="mt-1 text-2xl md:text-3xl font-extrabold tracking-tight text-white">Garantías de obra</h1>
          <p className="mt-1 text-xs md:text-sm text-slate-400">Consola de folios estructurales de todas las manzanas y lotes.</p>
        </header>

        {/* MÉTRICAS DE GARANTÍA: GRID 2x2 EN MÓVIL, 3 COLS EN DESKTOP */}
        <div className="mt-6 grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3 md:gap-4">
          <div className="p-3 sm:p-4 rounded-xl border border-slate-700 bg-slate-900 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-medium text-slate-400 truncate">Folios totales</p>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-800 text-sky-400 flex items-center justify-center shrink-0">
                <ShieldCheck size={15} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold tracking-tight text-white mt-1">{tickets.length}</p>
              <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 truncate">Ingresados en plataforma</p>
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl border border-slate-700 bg-slate-900 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-medium text-slate-400 truncate">Pendientes</p>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
                <AlertCircle size={15} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold tracking-tight text-amber-300 mt-1">{open}</p>
              <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 truncate">Por resolver o cerrar</p>
            </div>
          </div>

          <div className="col-span-2 md:col-span-1 p-3 sm:p-4 rounded-xl border border-slate-700 bg-slate-900 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-medium text-slate-400 truncate">Tiempo medio</p>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-800 text-slate-300 flex items-center justify-center shrink-0">
                <Clock size={15} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold tracking-tight text-white mt-1">{averageHours} h</p>
              <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 truncate">Desde creación hasta resolución</p>
            </div>
          </div>
        </div>

        <div className="mt-8">
          <WarrantyConsole tickets={tickets} adminId={context.userId} />
        </div>
      </main>
    </AppShell>
  );
}
