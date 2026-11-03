import { AlertCircle, AlertTriangle, CheckCircle2, Clock, Flame, Plus } from 'lucide-react';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { getResidentTickets } from '@/modules/tickets/actions';
import { ResidentTicketForm, ResidentTicketList } from '@/modules/tickets/resident-ticket-form';

export const dynamic = 'force-dynamic';

export default async function ResidentTicketsPage() {
  const context = await getCurrentClusterContext('resident');
  const tickets = context.unitId ? await getResidentTickets(context.unitId) : [];
  const serialized = tickets.map((ticket) => ({
    id: ticket.id,
    category: ticket.category,
    officialWarrantyFolio: ticket.officialWarrantyFolio,
    title: ticket.title,
    description: ticket.description,
    priority: ticket.priority,
    status: ticket.status,
    technicianNotes: ticket.technicianNotes,
    updatedAt: ticket.updatedAt.toISOString(),
    photoUrl: ticket.photoUrl,
  }));

  const openCount = serialized.filter((t) => t.status === 'OPEN').length;
  const inProgressCount = serialized.filter((t) => t.status === 'IN_PROGRESS').length;
  const resolvedCount = serialized.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length;
  const criticalCount = serialized.filter((t) => t.priority === 'URGENT' || t.priority === 'HIGH').length;

  return (
    <main className="min-h-screen bg-[#F8FAFC] p-4 md:p-6 pb-16 text-slate-900">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">QoreLiving · Comunidad</p>
            <h1 className="mt-1 text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900">Atención y Reportes</h1>
            <p className="mt-1 text-xs md:text-sm text-slate-500">Reporta incidencias a la administración y da seguimiento a tus solicitudes.</p>
          </div>
          <a
            href="#new"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs md:text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition active:scale-[0.99]"
          >
            <Plus size={16} />
            Nuevo reporte
          </a>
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
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Reportes ingresados</p>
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
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">En cuadrilla / revisión</p>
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
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Atendidos y cerrados</p>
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
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5 truncate">Alta prioridad</p>
            </div>
          </div>
        </div>

        <div id="new">
          <ResidentTicketForm unitId={context.unitId ?? ''} userId={context.userId} />
        </div>

        <section className="mt-8">
          <h2 className="mb-4 text-xl font-bold text-slate-900">Mis reportes y solicitudes</h2>
          <ResidentTicketList tickets={serialized} residentId={context.userId} />
        </section>
      </div>
    </main>
  );
}
