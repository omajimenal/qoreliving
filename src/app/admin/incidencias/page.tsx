import { redirect } from 'next/navigation';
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
  const tickets = rows.map(({ ticket, unit, resident }) => ({ id: ticket.id, folio: ticket.officialWarrantyFolio, title: ticket.title, description: ticket.description, priority: ticket.priority, status: ticket.status, unitNumber: unit.unitNumber, residentName: `${resident.firstName} ${resident.lastName}`, technicianNotes: ticket.technicianNotes, updatedAt: ticket.updatedAt.toISOString(), photoUrl: ticket.photoUrl }));
  return <main className="min-h-screen bg-slate-950 p-6"><div className="mx-auto max-w-7xl"><p className="text-sm font-semibold uppercase tracking-[0.25em] text-sky-400">QoreLiving · Administración</p><h1 className="mt-2 text-3xl font-bold">Incidencias comunitarias</h1><p className="mt-2 text-slate-400">Bandeja de mantenimiento de áreas comunes del clúster.</p><div className="mt-8"><AdminTicketBoard tickets={tickets} adminId={context.userId} assignees={assignees} /></div></div></main>;
}
