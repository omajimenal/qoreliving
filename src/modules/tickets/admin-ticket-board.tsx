'use client';

import { FormEvent, useState } from 'react';
import { updateTicketStatus } from './actions';
import { AlertCircle, AlertTriangle, CheckCircle2, Clock, Filter, Sparkles, User, Wrench } from 'lucide-react';

type TicketBoardItem = {
  id: string;
  folio: string | null;
  title: string;
  description: string;
  priority: string;
  status: string;
  unitNumber: string;
  residentName: string;
  technicianNotes: string | null;
  updatedAt: string;
  photoUrl: string | null;
};

type Assignee = { id: string; name: string };
const statuses = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;

export function AdminTicketBoard({
  tickets,
  adminId,
  assignees,
}: {
  tickets: TicketBoardItem[];
  adminId: string;
  assignees: Assignee[];
}) {
  const [mobileTab, setMobileTab] = useState<'OPEN' | 'IN_PROGRESS' | 'RESOLVED'>('OPEN');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  const openTickets = tickets.filter(
    (t) => t.status === 'OPEN' && (priorityFilter === 'ALL' || t.priority === priorityFilter)
  );
  const inProgressTickets = tickets.filter(
    (t) => t.status === 'IN_PROGRESS' && (priorityFilter === 'ALL' || t.priority === priorityFilter)
  );
  const resolvedTickets = tickets.filter(
    (t) => (t.status === 'RESOLVED' || t.status === 'CLOSED') && (priorityFilter === 'ALL' || t.priority === priorityFilter)
  );

  const totalOpen = tickets.filter((t) => t.status === 'OPEN').length;
  const totalInProgress = tickets.filter((t) => t.status === 'IN_PROGRESS').length;
  const totalResolved = tickets.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length;

  async function advance(event: FormEvent<HTMLFormElement>, ticket: TicketBoardItem) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = String(form.get('status')) as Exclude<typeof statuses[number], 'OPEN'>;
    const result = await updateTicketStatus({
      ticketId: ticket.id,
      newStatus: next,
      technicianNotes: notes[ticket.id],
      assignedTo: String(form.get('assignedTo') ?? '') || undefined,
      updatedBy: adminId,
    });
    if (result.ok) {
      setMessage(result.message);
      window.setTimeout(() => window.location.reload(), 400);
    } else {
      setMessage(result.message);
    }
  }

  function getPriorityBadge(priority: string) {
    switch (priority) {
      case 'URGENT':
        return (
          <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-black border-rose-500/30 bg-rose-500/15 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/20 dark:text-rose-300">
            Urgente
          </span>
        );
      case 'HIGH':
        return (
          <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-black border-amber-500/30 bg-amber-500/15 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/20 dark:text-amber-300">
            Alta
          </span>
        );
      case 'MEDIUM':
        return (
          <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-bold border-blue-500/30 bg-blue-500/15 text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/20 dark:text-blue-300">
            Media
          </span>
        );
      default:
        return (
          <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-bold border-slate-300/60 bg-slate-200/60 text-slate-700 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-300">
            Baja
          </span>
        );
    }
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case 'OPEN':
        return 'Abierto';
      case 'IN_PROGRESS':
        return 'En progreso';
      case 'RESOLVED':
        return 'Resuelto';
      case 'CLOSED':
        return 'Cerrado';
      default:
        return status;
    }
  }

  function renderTicketCard(ticket: TicketBoardItem) {
    return (
      <article
        className="liquid-glass-subtle rounded-2xl p-5 border border-white/60 dark:border-white/10 hover:bg-white/70 dark:hover:bg-slate-800/50 transition-all shadow-2xs flex flex-col justify-between space-y-3.5"
        key={ticket.id}
      >
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] font-black text-blue-700 dark:text-blue-400">
                {ticket.folio || 'SIN-FOLIO'}
              </span>
              <h3 className="mt-1 text-base font-black text-slate-900 dark:text-white">{ticket.title}</h3>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                {ticket.unitNumber} · <span className="font-bold text-slate-700 dark:text-slate-300">{ticket.residentName}</span>
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              {getPriorityBadge(ticket.priority)}
              <span className="liquid-pill px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-800/70 border-slate-200 dark:border-white/10">
                {getStatusLabel(ticket.status)}
              </span>
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
            {ticket.description}
          </p>

          {ticket.photoUrl && (
            <a
              className="mt-2.5 inline-flex items-center gap-1 text-xs font-extrabold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition"
              href={ticket.photoUrl}
              target="_blank"
              rel="noreferrer"
            >
              <span>Ver evidencia fotográfica</span>
              <span className="text-[10px]">↗</span>
            </a>
          )}
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-200/50 dark:border-white/10">
          <textarea
            value={notes[ticket.id] ?? ''}
            onChange={(event) =>
              setNotes((current) => ({ ...current, [ticket.id]: event.target.value }))
            }
            className="liquid-input min-h-20 w-full rounded-2xl p-3 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-2xs"
            placeholder={ticket.technicianNotes || 'Notas de avance o cuadrilla asignada...'}
          />

          <form onSubmit={(event) => void advance(event, ticket)} className="space-y-2.5">
            <div className="flex gap-2">
              <select
                name="status"
                defaultValue={ticket.status === 'OPEN' ? 'IN_PROGRESS' : ticket.status}
                className="liquid-input min-w-0 flex-1 rounded-xl p-2.5 text-xs font-bold text-slate-800 dark:text-white"
              >
                <option value="IN_PROGRESS">En proceso</option>
                <option value="RESOLVED">Marcar resuelto</option>
                <option value="CLOSED">Cerrar</option>
              </select>

              <select
                name="assignedTo"
                defaultValue=""
                className="liquid-input min-w-0 flex-1 rounded-xl p-2.5 text-xs font-bold text-slate-800 dark:text-white"
              >
                <option value="">Sin asignar</option>
                {assignees.map((assignee) => (
                  <option key={assignee.id} value={assignee.id}>
                    {assignee.name}
                  </option>
                ))}
              </select>
            </div>

            <button className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-xs font-black text-white shadow-xs hover:from-blue-700 hover:to-indigo-700 active:scale-95 transition-all">
              Guardar Avance
            </button>
          </form>
        </div>
      </article>
    );
  }

  return (
    <section className="liquid-glass rounded-[2.25rem] p-5 sm:p-7 shadow-sm border border-white/70 dark:border-white/10 space-y-6">
      {/* HEADER DE CONTROL: FILTRO DE PRIORIDAD Y MENSAJE DE ESTADO */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-1 border-b border-slate-200/50 dark:border-white/10">
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white">Tablero de Cuadrillas</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Seguimiento de mantenimiento preventivo y correctivo en áreas comunes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Filter size={14} className="text-slate-400 dark:text-slate-500 shrink-0" />
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Prioridad:</span>
          <select
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
            className="liquid-input rounded-2xl min-h-[38px] px-3.5 text-xs font-bold text-slate-800 dark:text-white shadow-2xs"
          >
            <option value="ALL" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Todas las prioridades</option>
            <option value="LOW" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Baja</option>
            <option value="MEDIUM" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Media</option>
            <option value="HIGH" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Alta</option>
            <option value="URGENT" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Urgente</option>
          </select>
        </div>
      </div>

      {message && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/15 dark:bg-emerald-500/20 p-4 text-xs font-black text-emerald-950 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* =========================================================================
          VISTA MÓVIL (< 768px): SELECTOR SEGMENTADO DE PESTAÑAS + LISTA VERTICAL
         ========================================================================= */}
      <div className="block md:hidden space-y-4">
        <div className="flex items-center justify-between p-1.5 rounded-full bg-slate-200/70 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 backdrop-blur-xl">
          <button
            type="button"
            onClick={() => setMobileTab('OPEN')}
            className={`flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 text-xs transition-all ${
              mobileTab === 'OPEN'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-bold'
                : 'bg-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white font-medium'
            }`}
          >
            <span>Abiertas</span>
            <span className="rounded-full bg-blue-500/30 text-[10px] px-1.5 py-0.2 font-mono">
              {totalOpen}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('IN_PROGRESS')}
            className={`flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 text-xs transition-all ${
              mobileTab === 'IN_PROGRESS'
                ? 'bg-amber-600 text-white shadow-md shadow-amber-600/20 font-bold'
                : 'bg-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white font-medium'
            }`}
          >
            <span>En Proceso</span>
            <span className="rounded-full bg-amber-500/30 text-[10px] px-1.5 py-0.2 font-mono">
              {totalInProgress}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('RESOLVED')}
            className={`flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 text-xs transition-all ${
              mobileTab === 'RESOLVED'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20 font-bold'
                : 'bg-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white font-medium'
            }`}
          >
            <span>Resueltas</span>
            <span className="rounded-full bg-emerald-500/30 text-[10px] px-1.5 py-0.2 font-mono">
              {totalResolved}
            </span>
          </button>
        </div>

        {/* LISTA VERTICAL FLUIDA EN MÓVIL SEGÚN LA PESTAÑA ACTIVA */}
        <div className="space-y-3.5">
          {mobileTab === 'OPEN' && (
            <>
              {openTickets.map((t) => renderTicketCard(t))}
              {openTickets.length === 0 && (
                <div className="py-12 text-center text-xs text-slate-400 dark:text-slate-500 font-medium">
                  No hay incidencias abiertas pendientes.
                </div>
              )}
            </>
          )}

          {mobileTab === 'IN_PROGRESS' && (
            <>
              {inProgressTickets.map((t) => renderTicketCard(t))}
              {inProgressTickets.length === 0 && (
                <div className="py-12 text-center text-xs text-slate-400 dark:text-slate-500 font-medium">
                  No hay incidencias actualmente en atención.
                </div>
              )}
            </>
          )}

          {mobileTab === 'RESOLVED' && (
            <>
              {resolvedTickets.map((t) => renderTicketCard(t))}
              {resolvedTickets.length === 0 && (
                <div className="py-12 text-center text-xs text-slate-400 dark:text-slate-500 font-medium">
                  No hay incidencias resueltas o cerradas con este filtro.
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* =========================================================================
          VISTA DESKTOP (>= 768px): 3 COLUMNAS KANBAN
         ========================================================================= */}
      <div className="hidden md:grid md:grid-cols-3 gap-5 items-start">
        {/* COLUMNA 1: ABIERTAS */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4 border border-white/70 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-white/10">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Abiertas</h3>
            </div>
            <span className="liquid-pill px-2.5 py-0.5 text-xs font-black text-blue-800 dark:text-blue-300 bg-blue-500/15 border-blue-500/25">
              {openTickets.length}
            </span>
          </div>

          <div className="space-y-3.5 max-h-[75vh] overflow-y-auto pr-1">
            {openTickets.map((t) => renderTicketCard(t))}
            {openTickets.length === 0 && (
              <div className="py-10 text-center text-xs text-slate-400 dark:text-slate-500 font-medium">
                Sin incidencias abiertas
              </div>
            )}
          </div>
        </div>

        {/* COLUMNA 2: EN PROGRESO */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4 border border-white/70 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-white/10">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <h3 className="text-sm font-black text-slate-900 dark:text-white">En Proceso</h3>
            </div>
            <span className="liquid-pill px-2.5 py-0.5 text-xs font-black text-amber-800 dark:text-amber-300 bg-amber-500/15 border-amber-500/25">
              {inProgressTickets.length}
            </span>
          </div>

          <div className="space-y-3.5 max-h-[75vh] overflow-y-auto pr-1">
            {inProgressTickets.map((t) => renderTicketCard(t))}
            {inProgressTickets.length === 0 && (
              <div className="py-10 text-center text-xs text-slate-400 dark:text-slate-500 font-medium">
                Sin incidencias en proceso
              </div>
            )}
          </div>
        </div>

        {/* COLUMNA 3: RESUELTAS / CERRADAS */}
        <div className="liquid-glass-elevated rounded-[2rem] p-4 border border-white/70 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-white/10">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Resueltas</h3>
            </div>
            <span className="liquid-pill px-2.5 py-0.5 text-xs font-black text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/25">
              {resolvedTickets.length}
            </span>
          </div>

          <div className="space-y-3.5 max-h-[75vh] overflow-y-auto pr-1">
            {resolvedTickets.map((t) => renderTicketCard(t))}
            {resolvedTickets.length === 0 && (
              <div className="py-10 text-center text-xs text-slate-400 dark:text-slate-500 font-medium">
                Sin incidencias concluidas
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
