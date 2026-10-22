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
    <main className="min-h-screen bg-[#F8FAFC] p-4 md:p-6 pb-16 text-slate-900">
      <div className="mx-auto max-w-7xl space-y-6">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">QoreLiving · Administración</p>
          <h1 className="mt-1 text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900">Incidencias comunitarias</h1>
          <p className="mt-1 text-xs md:text-sm text-slate-500">Bandeja de mantenimiento de áreas comunes y cuadrillas de servicio.</p>
        </header>

        {/* CONTADORES DE ESTADO: GRID 2x2 EN MÓVIL, 4 COLS EN DESKTOP */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 md:gap-4">
          {/* ABIERTOS */}
          <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Abiertos</p>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                <AlertCircle size={15} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold tracking-tight text-blue-700 mt-1">{openCount}</p>
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Por revisar y asignar</p>
            </div>
          </div>

          {/* EN PROGRESO */}
          <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">En progreso</p>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Clock size={15} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold tracking-tight text-amber-700 mt-1">{inProgressCount}</p>
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">En atención con cuadrilla</p>
            </div>
          </div>

          {/* RESUELTOS */}
          <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Resueltos</p>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 size={15} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold tracking-tight text-emerald-700 mt-1">{resolvedCount}</p>
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Solucionados / cerrados</p>
            </div>
          </div>

          {/* CRÍTICOS */}
          <div className="p-3 sm:p-4 rounded-xl border border-slate-200/80 bg-white shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">Críticos</p>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Flame size={15} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-bold tracking-tight text-rose-700 mt-1">{criticalCount}</p>
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Prioridad alta o urgente</p>
            </div>
          </div>
        </div>

        <div>
          <AdminTicketBoard tickets={tickets} adminId={context.userId} assignees={assignees} />
        </div>
      </div>
    </main>
  );
}
