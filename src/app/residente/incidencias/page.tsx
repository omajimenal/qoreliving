import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { getResidentTickets } from '@/modules/tickets/actions';
import { ResidentTicketForm, ResidentTicketList } from '@/modules/tickets/resident-ticket-form';

export const dynamic = 'force-dynamic';

export default async function ResidentTicketsPage() {
  const context = await getCurrentClusterContext('resident');
  const tickets = context.unitId ? await getResidentTickets(context.unitId) : [];
  const serialized = tickets.map((ticket) => ({ id: ticket.id, category: ticket.category, officialWarrantyFolio: ticket.officialWarrantyFolio, title: ticket.title, description: ticket.description, priority: ticket.priority, status: ticket.status, technicianNotes: ticket.technicianNotes, updatedAt: ticket.updatedAt.toISOString(), photoUrl: ticket.photoUrl }));
  return <main className="min-h-screen bg-slate-950 p-6"><div className="mx-auto max-w-5xl"><header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold uppercase tracking-[0.25em] text-sky-400">QoreLiving · Comunidad</p><h1 className="mt-2 text-3xl font-bold">Incidencias y reportes</h1><p className="mt-1 text-slate-400">Da seguimiento a garantías y desperfectos de tu privada.</p></div><a href="#new" className="rounded-lg bg-sky-500 px-4 py-3 font-semibold text-slate-950">+ Levantar Reporte o Servicio</a></header><div className="mt-8"><ResidentTicketForm unitId={context.unitId ?? ''} userId={context.userId} /></div><section className="mt-10"><h2 className="mb-4 text-2xl font-bold">Mis reportes</h2><ResidentTicketList tickets={serialized} residentId={context.userId} /></section></div></main>;
}
