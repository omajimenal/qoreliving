'use server';

import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { clusters, developments, supportTickets, units, userAssignments, users } from '@/shared/db/schema';
import { getCurrentClusterContext, type SessionRole } from '@/shared/lib/cluster-context';
import { sanitizeClientError } from '@/shared/lib/errors';
import { sendPushToClusterAdmins, sendPushToUnitResidents, sendPushToUser } from '@/shared/lib/web-push';
import { getReportCategoryLabel, type ReportCategoryId } from './report-categories';

export type TicketCategory = 'DEVELOPER_WARRANTY' | 'COMMUNITY_MAINTENANCE';
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TicketActionResult = { ok: true; message: string; ticketId?: string; folio?: string } | { ok: false; message: string };

function clusterCode(name: string): string { const match = /mz\s*(\d+)\s*lt\s*(\d+)/i.exec(name); return match ? `MZ${match[1]}LT${match[2]}` : name.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 20); }
function allowedOperator(role: SessionRole, category: TicketCategory): boolean { return role === 'SUPERUSER' || (category === 'DEVELOPER_WARRANTY' ? role === 'TENANT_ADMIN' : role === 'LOCAL_ADMIN' || role === 'TENANT_ADMIN'); }

export async function createSupportTicket(input: { unitId?: string; createdBy?: string; category: TicketCategory; title: string; description: string; photoUrl?: string; priority: TicketPriority; reportCategory?: ReportCategoryId }): Promise<TicketActionResult> {
  try {
    const context = await getCurrentClusterContext('resident');
    if (!context.unitId) return { ok: false, message: 'La sesión no tiene una vivienda asignada.' };
    // Hardening RBAC: Siempre forzar vivienda y creador desde la sesión del servidor
    const effectiveUnitId = context.unitId;
    const effectiveCreatedBy = context.userId;
    const reportCategoryLabel = getReportCategoryLabel(input.reportCategory);
    const rawTitle = input.title.trim();
    const title = reportCategoryLabel ? `[${reportCategoryLabel}] ${rawTitle}` : rawTitle; const description = input.description.trim();
    if (rawTitle.length < 4 || title.length > 200 || description.length < 10 || description.length > 10000) return { ok: false, message: 'El título o la descripción no tienen una longitud válida.' };
    if (input.photoUrl && input.photoUrl.length > 3_000_000) return { ok: false, message: 'La fotografía supera el tamaño máximo permitido.' };
    const result = await db.transaction(async (tx) => {
      const [unit] = await tx.select({ unit: units, cluster: clusters }).from(units).innerJoin(clusters, eq(clusters.id, units.clusterId)).where(and(eq(units.id, effectiveUnitId), eq(units.clusterId, context.clusterId))).limit(1);
      if (!unit) throw new Error('La unidad no está disponible.');
      const year = new Date().getUTCFullYear();
      const prefix = input.category === 'DEVELOPER_WARRANTY' ? `SADASI-GAR-${year}-` : `MNT-${clusterCode(unit.cluster.name)}-${year}-`;
      const [counter] = await tx.select({ count: sql<number>`count(*)::int` }).from(supportTickets).where(sql`${supportTickets.officialWarrantyFolio} like ${`${prefix}%`}`);
      const folio = `${prefix}${String(Number(counter?.count ?? 0) + 1).padStart(4, '0')}`;
      const [ticket] = await tx.insert(supportTickets).values({ unitId: unit.unit.id, createdBy: effectiveCreatedBy, category: input.category, officialWarrantyFolio: folio, title, description, photoUrl: input.photoUrl?.trim() || null, priority: input.priority, status: 'OPEN' }).returning({ id: supportTickets.id });
      return { id: ticket.id, folio };
    });

    // Despacho de notificaciones push estrictamente acotado a los LOCAL_ADMIN activos del clúster
    if (context.clusterId) {
      void sendPushToClusterAdmins(context.clusterId, {
        title: input.category === 'DEVELOPER_WARRANTY' ? '🏗️ Garantía de Desarrolladora Registrada' : '🛠️ Nueva Incidencia Reportada',
        message: `Reporte ${result.folio}: ${title}`,
        actionUrl: '/admin/incidencias',
        category: 'INCIDENCIAS',
        tag: `ticket-${result.id}-${Date.now()}`,
      });
    }

    return { ok: true, message: `Reporte creado con folio ${result.folio}.`, ticketId: result.id, folio: result.folio };
  } catch (error) { return { ok: false, message: sanitizeClientError(error, 'No fue posible crear el reporte.') }; }
}

export async function updateTicketStatus(input: { ticketId: string; newStatus: Exclude<TicketStatus, 'OPEN'>; technicianNotes?: string; updatedBy: string; assignedTo?: string }): Promise<TicketActionResult> {
  try {
    const context = await getCurrentClusterContext('protected');
    if (context.userId !== input.updatedBy) return { ok: false, message: 'La sesión no coincide con el usuario que actualiza.' };
    const [row] = context.role === 'TENANT_ADMIN' || context.role === 'SUPERUSER'
      ? await db.select({ ticket: supportTickets, unit: units }).from(supportTickets).innerJoin(units, eq(units.id, supportTickets.unitId)).innerJoin(clusters, eq(clusters.id, units.clusterId)).innerJoin(developments, eq(developments.id, clusters.developmentId)).where(and(eq(supportTickets.id, input.ticketId), eq(developments.tenantId, context.tenantId))).limit(1)
      : await db.select({ ticket: supportTickets, unit: units }).from(supportTickets).innerJoin(units, eq(units.id, supportTickets.unitId)).where(and(eq(supportTickets.id, input.ticketId), eq(units.clusterId, context.clusterId))).limit(1);
    if (!row || !allowedOperator(context.role, row.ticket.category)) return { ok: false, message: 'No tienes permisos para actualizar este reporte.' };
    const note = input.technicianNotes?.trim();
    const appendedNotes = note ? `${row.ticket.technicianNotes ? `${row.ticket.technicianNotes}\n` : ''}[${new Date().toISOString()}] ${context.displayName}: ${note}` : row.ticket.technicianNotes;
    const [updated] = await db.update(supportTickets).set({ status: input.newStatus, technicianNotes: appendedNotes, assignedTo: input.assignedTo || undefined, updatedAt: new Date(), resolvedAt: input.newStatus === 'RESOLVED' ? new Date() : row.ticket.resolvedAt }).where(eq(supportTickets.id, input.ticketId)).returning({ id: supportTickets.id });

    // Notificar al residente creador del reporte (y a los residentes de la vivienda)
    if (updated) {
      if (row.ticket.createdBy) {
        void sendPushToUser(row.ticket.createdBy, {
          title: `📋 Reporte Actualizado (${row.ticket.officialWarrantyFolio || 'Incidencia'})`,
          message: `Tu reporte cambió a estado ${input.newStatus}.${note ? ` Comentarios: ${note}` : ''}`,
          actionUrl: '/residente/incidencias',
          category: 'INCIDENCIAS',
          tag: `ticket-update-${input.ticketId}-${Date.now()}`,
        });
      } else if (row?.unit?.id) {
        void sendPushToUnitResidents(row.unit.id, {
          title: `📋 Reporte Actualizado (${row.ticket.officialWarrantyFolio || 'Incidencia'})`,
          message: `Tu reporte cambió a estado ${input.newStatus}.${note ? ` Comentarios: ${note}` : ''}`,
          actionUrl: '/residente/incidencias',
          category: 'INCIDENCIAS',
          tag: `ticket-update-${input.ticketId}-${Date.now()}`,
        });
      }
    }

    return updated ? { ok: true, message: 'Reporte actualizado.', ticketId: updated.id } : { ok: false, message: 'El reporte ya no está disponible.' };
  } catch (error) { return { ok: false, message: sanitizeClientError(error, 'No fue posible actualizar el reporte.') }; }
}

export async function confirmTicketResolution(input: { ticketId: string; residentId: string; rating: number; feedback: string }): Promise<TicketActionResult> {
  try {
    const context = await getCurrentClusterContext('resident');
    if (context.userId !== input.residentId) return { ok: false, message: 'La sesión no corresponde al residente.' };
    if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) return { ok: false, message: 'La calificación debe ser de 1 a 5.' };
    const [ticket] = await db.select({ id: supportTickets.id, status: supportTickets.status, unitId: supportTickets.unitId }).from(supportTickets).where(and(eq(supportTickets.id, input.ticketId), eq(supportTickets.unitId, context.unitId ?? ''))).limit(1);
    if (!ticket || ticket.status !== 'RESOLVED') return { ok: false, message: 'El reporte aún no está listo para confirmación.' };
    const [updated] = await db.update(supportTickets).set({ status: 'CLOSED', resolutionConfirmedBy: context.userId, resolutionRating: String(input.rating), resolutionFeedback: input.feedback.trim().slice(0, 2000), updatedAt: new Date() }).where(and(eq(supportTickets.id, ticket.id), eq(supportTickets.status, 'RESOLVED'))).returning({ id: supportTickets.id });
    return updated ? { ok: true, message: 'Reparación confirmada y reporte cerrado.' } : { ok: false, message: 'El reporte ya fue actualizado.' };
  } catch (error) { return { ok: false, message: sanitizeClientError(error, 'No fue posible confirmar la reparación.') }; }
}

export async function getResidentTickets(unitId?: string) {
  const context = await getCurrentClusterContext('resident');
  if (!context.unitId) throw new Error('La sesión no tiene una vivienda asignada.');
  // Hardening RBAC: Prevenir IDOR forzando la vivienda de la sesión autenticada
  const effectiveUnitId = context.unitId;
  try {
    return await db
      .select({ ticket: supportTickets })
      .from(supportTickets)
      .innerJoin(units, eq(units.id, supportTickets.unitId))
      .where(
        and(
          eq(supportTickets.unitId, effectiveUnitId),
          eq(units.clusterId, context.clusterId)
        )
      )
      .orderBy(desc(supportTickets.updatedAt))
      .then((rows) => rows.map((r) => r.ticket));
  } catch (error) {
    console.warn('Advertencia DB al consultar reportes de residente (usando lista vacía):', error);
    return [];
  }
}

export async function getCommunityTickets(clusterId: string, allowDevFallback = false) {
  const context = await getCurrentClusterContext(allowDevFallback ? 'admin' : 'protected');
  if (context.clusterId !== clusterId || !allowedOperator(context.role, 'COMMUNITY_MAINTENANCE')) throw new Error('No tienes permisos para consultar incidencias comunitarias.');
  try {
    return await db.select({ ticket: supportTickets, unit: units, resident: users }).from(supportTickets).innerJoin(units, eq(units.id, supportTickets.unitId)).innerJoin(users, eq(users.id, supportTickets.createdBy)).where(and(eq(units.clusterId, clusterId), eq(supportTickets.category, 'COMMUNITY_MAINTENANCE'))).orderBy(desc(supportTickets.updatedAt));
  } catch (error) {
    console.warn('Advertencia DB al consultar incidencias comunitarias (usando lista vacía):', error);
    return [];
  }
}

export async function getWarrantyTickets(tenantId: string) {
  const context = await getCurrentClusterContext('protected');
  if (context.tenantId !== tenantId || !['TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) throw new Error('No tienes permisos para consultar garantías de obra.');
  try {
    return await db.select({ ticket: supportTickets, unit: units, cluster: clusters, resident: users }).from(supportTickets).innerJoin(units, eq(units.id, supportTickets.unitId)).innerJoin(clusters, eq(clusters.id, units.clusterId)).innerJoin(developments, eq(developments.id, clusters.developmentId)).innerJoin(users, eq(users.id, supportTickets.createdBy)).where(and(eq(developments.tenantId, tenantId), eq(supportTickets.category, 'DEVELOPER_WARRANTY'))).orderBy(desc(supportTickets.updatedAt));
  } catch (error) {
    console.warn('Advertencia DB al consultar garantías de obra (usando lista vacía):', error);
    return [];
  }
}

export async function getTicketAssignees(clusterId: string) {
  const context = await getCurrentClusterContext('protected');
  if (context.clusterId !== clusterId || !allowedOperator(context.role, 'COMMUNITY_MAINTENANCE')) throw new Error('No tienes permisos para consultar personal.');
  try {
    return await db.select({ id: users.id, name: sql<string>`concat(${users.firstName}, ' ', ${users.lastName})` }).from(users).innerJoin(userAssignments, eq(userAssignments.userId, users.id)).where(and(eq(userAssignments.clusterId, clusterId), inArray(userAssignments.role, ['LOCAL_ADMIN', 'CLUBHOUSE_STAFF', 'SECURITY_GUARD'])));
  } catch (error) {
    console.warn('Advertencia DB al consultar personal asignado:', error);
    return [];
  }
}
