'use client';

import { FormEvent, useState } from 'react';
import { updateTicketStatus } from './actions';

type WarrantyItem = { id: string; folio: string | null; title: string; description: string; priority: string; status: string; unitNumber: string; clusterName: string; residentName: string; technicianNotes: string | null; updatedAt: string };

export function WarrantyConsole({ tickets, adminId }: { tickets: WarrantyItem[]; adminId: string }) {
  const [message, setMessage] = useState(''); const [notes, setNotes] = useState<Record<string, string>>({}); const [filter, setFilter] = useState('ALL');
  const visible = tickets.filter((ticket) => filter === 'ALL' || ticket.status === filter);
  async function update(event: FormEvent<HTMLFormElement>, ticket: WarrantyItem) { event.preventDefault(); const status = String(new FormData(event.currentTarget).get('status')) as 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'; const result = await updateTicketStatus({ ticketId: ticket.id, newStatus: status, technicianNotes: notes[ticket.id], updatedBy: adminId }); setMessage(result.message); if (result.ok) window.setTimeout(() => window.location.reload(), 400); }
  return (
    <section className="rounded-[2.25rem] liquid-glass p-6 sm:p-7 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-sm font-bold text-slate-800 dark:text-white">{visible.length} folios visibles</p>
        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="liquid-input rounded-2xl p-2.5 text-xs font-semibold text-slate-800 dark:text-white"
        >
          <option value="ALL">Todos los estatus</option>
          <option value="OPEN">Abiertos</option>
          <option value="IN_PROGRESS">En proceso</option>
          <option value="RESOLVED">Resueltos</option>
          <option value="CLOSED">Cerrados</option>
        </select>
      </div>

      {message && (
        <div className="p-3.5 rounded-2xl bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 text-xs font-semibold text-sky-800 dark:text-sky-300">
          {message}
        </div>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[950px] text-left text-sm">
          <thead className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-200/60 dark:border-white/10 pb-3">
            <tr>
              <th className="p-3">Folio</th>
              <th className="p-3">Casa / Clúster</th>
              <th className="p-3">Problema</th>
              <th className="p-3">Prioridad</th>
              <th className="p-3">Estado</th>
              <th className="p-3">Seguimiento</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {visible.map((ticket) => (
              <tr className="align-top hover:bg-white/40 dark:hover:bg-white/5 transition-colors" key={ticket.id}>
                <td className="p-3 font-mono text-xs font-bold text-amber-600 dark:text-amber-400">{ticket.folio}</td>
                <td className="p-3 font-medium text-slate-900 dark:text-white">
                  {ticket.unitNumber}
                  <br />
                  <span className="text-xs text-slate-500 dark:text-slate-400">{ticket.clusterName}</span>
                </td>
                <td className="max-w-xs p-3">
                  <p className="font-bold text-slate-900 dark:text-white">{ticket.title}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{ticket.description}</p>
                </td>
                <td className="p-3">
                  <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-bold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300">
                    {ticket.priority}
                  </span>
                </td>
                <td className="p-3">
                  <span
                    className={`liquid-pill px-2.5 py-0.5 text-[10px] font-bold ${
                      ticket.status === 'CLOSED'
                        ? 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                        : ticket.status === 'RESOLVED'
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : ticket.status === 'IN_PROGRESS'
                        ? 'bg-blue-500/10 text-blue-700 dark:text-blue-300'
                        : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {ticket.status}
                  </span>
                </td>
                <td className="p-3 space-y-2">
                  <textarea
                    value={notes[ticket.id] ?? ''}
                    onChange={(event) =>
                      setNotes((current) => ({ ...current, [ticket.id]: event.target.value }))
                    }
                    className="liquid-input min-h-16 w-56 p-2 text-xs text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    placeholder="Cuadrilla / avance..."
                  />
                  <form onSubmit={(event) => void update(event, ticket)} className="flex gap-2">
                    <select
                      name="status"
                      defaultValue={ticket.status === 'OPEN' ? 'IN_PROGRESS' : ticket.status}
                      className="liquid-input p-1.5 text-xs text-slate-800 dark:text-white"
                    >
                      <option value="IN_PROGRESS">En proceso</option>
                      <option value="RESOLVED">Resuelto</option>
                      <option value="CLOSED">Cerrar</option>
                    </select>
                    <button className="liquid-pill bg-sky-600 hover:bg-sky-700 px-3 py-1 text-xs font-bold text-white shadow-xs cursor-pointer">
                      Guardar
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {visible.length === 0 && (
        <p className="py-6 text-center text-xs text-slate-400 dark:text-slate-500">
          No hay garantías con este filtro.
        </p>
      )}
    </section>
  );
}
