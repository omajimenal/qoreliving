'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/shared/db/client';
import {
  clusterMemberships,
  userAssignments,
  type CommitteeRole,
} from '@/shared/db/schema';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';

export interface UpdateCommitteeStatusInput {
  committeeRole: CommitteeRole;
  canHostEvents: boolean;
}

export interface CommitteeStatusResult {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * Consulta el cargo de comité y facultades del residente en el clúster.
 */
export async function getResidentCommitteeStatus(
  userId: string,
  clusterId: string
): Promise<{ committeeRole: CommitteeRole; canHostCommunityEvents: boolean }> {
  try {
    const context = await getCurrentClusterContext('protected');
    const effectiveClusterId = context.role === 'SUPERUSER' ? clusterId : context.clusterId;
    const effectiveUserId = ['RESIDENT_OWNER', 'RESIDENT_TENANT'].includes(context.role)
      ? context.userId
      : userId;

    const [membership] = await db
      .select({
        committeeRole: clusterMemberships.committeeRole,
        canHostCommunityEvents: clusterMemberships.canHostCommunityEvents,
      })
      .from(clusterMemberships)
      .where(
        and(
          eq(clusterMemberships.userId, effectiveUserId),
          eq(clusterMemberships.clusterId, effectiveClusterId)
        )
      )
      .limit(1);

    if (membership) {
      return {
        committeeRole: (membership.committeeRole as CommitteeRole) || 'NONE',
        canHostCommunityEvents: Boolean(membership.canHostCommunityEvents),
      };
    }
  } catch (err) {
    console.warn('[COMMITTEE] Error al consultar estatus de comité:', err);
  }

  return { committeeRole: 'NONE', canHostCommunityEvents: false };
}

/**
 * Server Action protegida para asignar/modificar el cargo de comité y permisos
 * de asamblea / eventos extraordinarios a un residente en su clúster.
 */
export async function updateResidentCommitteeStatusAction(
  targetUserId: string,
  clusterId: string,
  data: UpdateCommitteeStatusInput
): Promise<CommitteeStatusResult> {
  try {
    // 1. Validar autenticación y rol administrativo (LOCAL_ADMIN, TENANT_ADMIN o SUPERUSER)
    const context = await requireFinanceAdminContext(true);

    if (!targetUserId || !clusterId) {
      return { success: false, error: 'Identificadores de usuario o clúster no proporcionados.' };
    }

    if (context.role !== 'SUPERUSER' && context.clusterId !== clusterId) {
      return {
        success: false,
        error: '403 Forbidden: No cuentas con privilegios para administrar este clúster.',
      };
    }

    const [residentInCluster] = await db
      .select({ id: userAssignments.id })
      .from(userAssignments)
      .where(
        and(
          eq(userAssignments.userId, targetUserId),
          eq(userAssignments.clusterId, clusterId)
        )
      )
      .limit(1);

    const [existingMembershipCheck] = await db
      .select({ id: clusterMemberships.id })
      .from(clusterMemberships)
      .where(
        and(
          eq(clusterMemberships.userId, targetUserId),
          eq(clusterMemberships.clusterId, clusterId)
        )
      )
      .limit(1);

    if (!residentInCluster && !existingMembershipCheck) {
      return {
        success: false,
        error: 'El usuario especificado no pertenece al clúster activo.',
      };
    }

    const committeeRole = data.committeeRole || 'NONE';
    const canHostCommunityEvents = Boolean(data.canHostEvents);

    // 2. Verificar si ya existe membresía de clúster para este usuario
    const [existingMembership] = await db
      .select()
      .from(clusterMemberships)
      .where(
        and(
          eq(clusterMemberships.userId, targetUserId),
          eq(clusterMemberships.clusterId, clusterId)
        )
      )
      .limit(1);

    if (existingMembership) {
      await db
        .update(clusterMemberships)
        .set({
          committeeRole,
          canHostCommunityEvents,
        })
        .where(eq(clusterMemberships.id, existingMembership.id));
    } else {
      // Resolver rol base de asignación si existe
      const [assignment] = await db
        .select({ role: userAssignments.role })
        .from(userAssignments)
        .where(
          and(
            eq(userAssignments.userId, targetUserId),
            eq(userAssignments.clusterId, clusterId)
          )
        )
        .limit(1);

      const baseRole = assignment?.role || 'RESIDENT_OWNER';

      await db.insert(clusterMemberships).values({
        userId: targetUserId,
        clusterId,
        role: baseRole,
        committeeRole,
        canHostCommunityEvents,
      });
    }

    // 3. Revalidar vistas administrativas y del residente
    revalidatePath('/admin/residentes');
    revalidatePath(`/admin/residentes/${targetUserId}`);
    revalidatePath('/residente/amenidades');

    const roleName =
      committeeRole === 'PRESIDENTE'
        ? 'Presidente de Comité'
        : committeeRole === 'SECRETARIO'
        ? 'Secretario'
        : committeeRole === 'TESORERO'
        ? 'Tesorero'
        : committeeRole === 'VOCAL'
        ? 'Vocal'
        : 'Sin cargo de comité';

    return {
      success: true,
      message: `Cargo actualizado a "${roleName}" correctamente.`,
    };
  } catch (error: any) {
    console.error('[COMMITTEE ERROR] Excepción al actualizar cargo de comité:', error);
    return {
      success: false,
      error: error?.message || 'Error inesperado al actualizar cargo de comité.',
    };
  }
}
