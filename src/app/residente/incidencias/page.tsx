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
    <main className="min-h-screen bg-transparent p-3 sm:p-4 md:p-6 pb-24 text-slate-900 dark:text-slate-100">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 px-1">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 liquid-glass-subtle border border-emerald-500/20 text-[11px] font-bold uppercase tracking-[0.2em] text-[#00875a] dark:text-emerald-400 mb-2">
              <span>QoreLiving</span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span>Comunidad</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">Atención y Reportes</h1>
            <p className="mt-1 text-xs md:text-sm text-slate-500 dark:text-slate-400">Reporta incidencias a la administración y da seguimiento a tus solicitudes.</p>
          </div>
          <a
            href="#new"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 px-5 py-2.5 text-xs md:text-sm font-bold text-white dark:text-slate-900 shadow-md transition active:scale-[0.98] liquid-pill"
          >
            <Plus size={16} />
            <span>Nuevo reporte</span>
          </a>
        </header>

        {/* CONTADORES DE ESTADO: GRID 2x2 EN MÓVIL, 4 COLS EN DESKTOP */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 md:gap-4">
          {/* ABIERTOS */}
          <div className="p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated flex flex-col justify-between transition-all hover:scale-[1.01]">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 truncate">Abiertos</p>
              <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-blue-500/15 border border-blue-400/30 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                <AlertCircle size={16} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-blue-700 dark:text-blue-400 mt-2">{openCount}</p>
              <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Reportes ingresados</p>
            </div>
          </div>

          {/* EN PROGRESO */}
          <div className="p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated flex flex-col justify-between transition-all hover:scale-[1.01]">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 truncate">En progreso</p>
              <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Clock size={16} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-amber-700 dark:text-amber-400 mt-2">{inProgressCount}</p>
              <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">En cuadrilla / revisión</p>
            </div>
          </div>

          {/* RESUELTOS */}
          <div className="p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated flex flex-col justify-between transition-all hover:scale-[1.01]">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 truncate">Resueltos</p>
              <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <CheckCircle2 size={16} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-emerald-700 dark:text-emerald-400 mt-2">{resolvedCount}</p>
              <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Atendidos y cerrados</p>
            </div>
          </div>

          {/* CRÍTICOS */}
          <div className="p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated flex flex-col justify-between transition-all hover:scale-[1.01]">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 truncate">Críticos</p>
              <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-800 dark:text-rose-300 flex items-center justify-center shrink-0">
                <Flame size={16} />
              </span>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-rose-700 dark:text-rose-400 mt-2">{criticalCount}</p>
              <p className="text-[10px] sm:text-xs font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Alta prioridad</p>
            </div>
          </div>
        </div>

        <div id="new">
          <ResidentTicketForm unitId={context.unitId ?? ''} userId={context.userId} />
        </div>

        <section className="mt-8">
          <h2 className="mb-4 text-xl font-extrabold text-slate-900 dark:text-white px-1">Mis reportes y solicitudes</h2>
          <ResidentTicketList tickets={serialized} residentId={context.userId} />
        </section>
      </div>
    </main>
  );
}
