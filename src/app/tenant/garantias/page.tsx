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
      <main className="mx-auto max-w-7xl pb-16 space-y-6">
        <header className="liquid-glass-elevated rounded-[2.25rem] p-6">
          <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 bg-amber-500/10 dark:bg-amber-500/20">
            Postventa & Garantías
          </span>
          <h1 className="mt-2 text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Garantías de Obra
          </h1>
          <p className="mt-1 text-xs md:text-sm text-slate-500 dark:text-slate-400">
            Consola de folios estructurales de todas las manzanas y lotes.
          </p>
        </header>

        {/* MÉTRICAS DE GARANTÍA: GRID 2x2 EN MÓVIL, 3 COLS EN DESKTOP */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
          <div className="p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated shadow-sm flex flex-col justify-between min-h-[110px]">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">Folios totales</p>
              <span className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <ShieldCheck size={16} />
              </span>
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-2">{tickets.length}</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">Ingresados en plataforma</p>
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated shadow-sm flex flex-col justify-between min-h-[110px]">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">Pendientes</p>
              <span className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertCircle size={16} />
              </span>
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400 mt-2">{open}</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">Por resolver o cerrar</p>
            </div>
          </div>

          <div className="col-span-2 md:col-span-1 p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated shadow-sm flex flex-col justify-between min-h-[110px]">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">Tiempo medio</p>
              <span className="w-8 h-8 rounded-xl bg-slate-900/10 dark:bg-white/10 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                <Clock size={16} />
              </span>
            </div>
            <div>
              <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-2">{averageHours} h</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">Desde creación hasta resolución</p>
            </div>
          </div>
        </div>

        <div>
          <WarrantyConsole tickets={tickets} adminId={context.userId} />
        </div>
      </main>
    </AppShell>
  );
}
