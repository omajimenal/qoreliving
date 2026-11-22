import { redirect } from 'next/navigation';
import { AlertCircle, AlertTriangle, CheckCircle2, Clock, Flame, Wrench } from 'lucide-react';
import { getCommunityTickets, getTicketAssignees } from '@/modules/tickets/actions';
import { AdminTicketBoard } from '@/modules/tickets/admin-ticket-board';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';

export const dynamic = 'force-dynamic';

export default async function AdminTicketsPage() {
  const context = await requireFinanceAdminContext(true);
  if (!['LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) redirect('/login?error=forbidden');
  let rows: Awaited<ReturnType<typeof getCommunityTickets>> = [];
  let assignees: Awaited<ReturnType<typeof getTicketAssignees>> = [];
  try {
    [rows, assignees] = await Promise.all([getCommunityTickets(context.clusterId, true), getTicketAssignees(context.clusterId)]);
  } catch (err) {
    console.warn('Advertencia al consultar incidencias de admin:', err);
  }
  const tickets = rows.map(({ ticket, unit, resident }) => ({
    id: ticket.id,
    folio: ticket.officialWarrantyFolio,
    title: ticket.title,
    description: ticket.description,
    priority: ticket.priority,
    status: ticket.status,
    unitNumber: unit.unitNumber,
    residentName: `${resident.firstName} ${resident.lastName}`,
    technicianNotes: ticket.technicianNotes,
    updatedAt: ticket.updatedAt.toISOString(),
    photoUrl: ticket.photoUrl,
  }));

  const openCount = tickets.filter((t) => t.status === 'OPEN').length;
  const inProgressCount = tickets.filter((t) => t.status === 'IN_PROGRESS').length;
  const resolvedCount = tickets.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length;
  const criticalCount = tickets.filter((t) => t.priority === 'URGENT' || t.priority === 'HIGH').length;

  return (
    <main className="mx-auto max-w-7xl space-y-6 pb-20">
      {/* =========================================================================
          ENCABEZADO EJECUTIVO
         ========================================================================= */}
      <header className="liquid-glass-elevated rounded-[2.25rem] p-6 sm:p-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center shadow-sm">
        <div>
          <span className="liquid-pill px-3 py-1 text-[11px] font-bold text-blue-800 dark:text-blue-300 bg-blue-500/15 dark:bg-blue-500/20 border-blue-500/30">
            QoreLiving · Administración
          </span>
          <h1 className="mt-2 text-2xl md:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            Incidencias Comunitarias
          </h1>
          <p className="mt-1 text-xs md:text-sm font-medium text-slate-500 dark:text-slate-400">
            Bandeja de mantenimiento de áreas comunes, seguimiento y cuadrillas de servicio.
          </p>
        </div>
      </header>

      {/* =========================================================================
          CONTADORES DE ESTADO: GRID 2x2 EN MÓVIL, 4 COLS EN DESKTOP
         ========================================================================= */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {/* ABIERTOS */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between shadow-sm border border-white/70 dark:border-white/10">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">Abiertos</p>
            <span className="w-9 h-9 rounded-2xl bg-blue-500/15 dark:bg-blue-500/20 text-blue-700 dark:text-blue-400 border border-blue-500/25 dark:border-blue-500/30 flex items-center justify-center shrink-0 shadow-2xs">
              <AlertCircle size={17} />
            </span>
          </div>
          <div className="mt-2">
            <p className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-blue-700 dark:text-blue-400">{openCount}</p>
            <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Por revisar y asignar</p>
          </div>
        </div>

        {/* EN PROGRESO */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between shadow-sm border border-white/70 dark:border-white/10">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">En progreso</p>
            <span className="w-9 h-9 rounded-2xl bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/25 dark:border-amber-500/30 flex items-center justify-center shrink-0 shadow-2xs">
              <Clock size={17} />
            </span>
          </div>
          <div className="mt-2">
            <p className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-amber-700 dark:text-amber-400">{inProgressCount}</p>
            <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">En atención con cuadrilla</p>
          </div>
        </div>

        {/* RESUELTOS */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between shadow-sm border border-white/70 dark:border-white/10">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">Resueltos</p>
            <span className="w-9 h-9 rounded-2xl bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 dark:border-emerald-500/30 flex items-center justify-center shrink-0 shadow-2xs">
              <CheckCircle2 size={17} />
            </span>
          </div>
          <div className="mt-2">
            <p className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-emerald-700 dark:text-emerald-400">{resolvedCount}</p>
            <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Solucionados / cerrados</p>
          </div>
        </div>

        {/* CRÍTICOS */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-5 flex flex-col justify-between shadow-sm border border-white/70 dark:border-white/10">
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">Críticos</p>
            <span className="w-9 h-9 rounded-2xl bg-rose-500/15 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/25 dark:border-rose-500/30 flex items-center justify-center shrink-0 shadow-2xs">
              <Flame size={17} />
            </span>
          </div>
          <div className="mt-2">
            <p className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-rose-700 dark:text-rose-400">{criticalCount}</p>
            <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Prioridad Alta / Urgente</p>
          </div>
        </div>
      </div>

      <AdminTicketBoard tickets={tickets} adminId={context.userId} assignees={assignees} />
    </main>
  );
}
