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
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  const filtered = tickets.filter(
    (ticket) =>
      (statusFilter === 'ALL' || ticket.status === statusFilter) &&
      (priorityFilter === 'ALL' || ticket.priority === priorityFilter)
  );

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

  return (
    <section className="liquid-glass rounded-[2.25rem] p-6 sm:p-7 shadow-sm border border-white/70 dark:border-white/10 space-y-5">
      {/* FILTROS SEGMENTADOS */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-2">
        <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-full bg-slate-200/70 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 backdrop-blur-xl">
          {[
            { value: 'ALL', label: 'Todos' },
            { value: 'OPEN', label: 'Abiertos' },
            { value: 'IN_PROGRESS', label: 'En progreso' },
            { value: 'RESOLVED', label: 'Resueltos' },
            { value: 'CLOSED', label: 'Cerrados' },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`min-h-[36px] rounded-full px-3.5 text-xs transition-all ${
                statusFilter === tab.value
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-semibold'
                  : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 font-medium'
              }`}
            >
              {tab.label}
            </button>
          ))}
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

      {/* GRID DE INCIDENCIAS */}
      <div className="grid gap-4 lg:grid-cols-2">
        {filtered.map((ticket) => (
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
        ))}

        {filtered.length === 0 && (
          <div className="col-span-full py-10 text-center text-slate-400 dark:text-slate-500 font-medium text-xs">
            No hay incidencias reportadas con estos filtros seleccionados.
          </div>
        )}
      </div>
    </section>
  );
}
