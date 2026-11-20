'use server';

import bcrypt from 'bcryptjs';
import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/shared/db/client';
import {
  clusterMemberships,
  clusters,
  developments,
  units,
  userAssignments,
  users,
} from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { canManageUserLifecycle, canResetUserPassword, ROLE_HIERARCHY } from '@/modules/auth/hierarchy';
import { sendWelcomeCredentialsEmail } from '@/modules/email';

export type ResetPasswordResult = {
  success: boolean;
  tempPassword?: string;
  error?: string;
};

export type UserLifecycleResult = {
  success: boolean;
  message?: string;
  error?: string;
};

/**
 * Resuelve el rol de un usuario destino dentro de un clúster específico.
 */
async function resolveUserRoleInCluster(
  targetUserId: string,
  clusterId: string,
  actorRole: string
): Promise<string> {
  // 1. Buscar en cluster_memberships
  const [membership] = await db
    .select()
    .from(clusterMemberships)
    .where(
      and(
        eq(clusterMemberships.userId, targetUserId),
        eq(clusterMemberships.clusterId, clusterId)
      )
    )
    .limit(1);

  if (membership?.role) {
    return membership.role;
  }

  // 2. Buscar en user_assignments
  const [assignment] = await db
    .select()
    .from(userAssignments)
    .where(
      and(
        eq(userAssignments.userId, targetUserId),
        eq(userAssignments.clusterId, clusterId)
      )
    )
    .limit(1);

  if (assignment?.role) {
    return assignment.role;
  }

  // 3. Fallback para SUPERUSER si el usuario destino tiene asignación en otro clúster
  if (actorRole === 'SUPERUSER') {
    const [anyAssignment] = await db
      .select()
      .from(userAssignments)
      .where(eq(userAssignments.userId, targetUserId))
      .limit(1);
    if (anyAssignment?.role) {
      return anyAssignment.role;
    }
  }

  // Default a RESIDENT_OWNER si está en el padrón
  return 'RESIDENT_OWNER';
}

/**
 * Valida la pertenencia y alcance jerárquico del actor sobre el clúster.
 */
async function validateActorClusterScope(
  actorRole: string,
  actorClusterId: string | undefined,
  assignedClusters: Array<{ id: string }> | undefined,
  tenantId: string | undefined,
  clusterId: string
): Promise<boolean> {
  if (actorRole === 'SUPERUSER') {
    return true;
  }

  const isActorInCluster =
    actorClusterId === clusterId ||
    assignedClusters?.some((c) => c.id === clusterId);

  if (actorRole === 'TENANT_ADMIN') {
    if (isActorInCluster) return true;
    if (!tenantId) return false;

    // Verificar si el cluster pertenece a algún desarrollo del tenant del administrador
    const [clusterRecord] = await db
      .select({ id: clusters.id })
      .from(clusters)
      .innerJoin(developments, eq(developments.id, clusters.developmentId))
      .where(and(eq(clusters.id, clusterId), eq(developments.tenantId, tenantId)))
      .limit(1);

    return Boolean(clusterRecord);
  }

  if (actorRole === 'LOCAL_ADMIN') {
    return Boolean(isActorInCluster);
  }

  // Roles subordinados no tienen autorización administrativa
  return false;
}

/**
 * Restablece la contraseña de un usuario subordinado generando una clave
 * temporal legible (formato Qore-XXXX) y forzando must_change_password = true.
 *
 * Jerarquía estricta:
 * - SUPERUSER: Puede resetear a cualquier usuario.
 * - TENANT_ADMIN: Puede resetear a roles subordinados dentro de los clústeres de su desarrollo.
 * - LOCAL_ADMIN: Solo puede resetear a STAFF, GUARD o RESIDENT de su propio clúster.
 * - Subordinados: Rechazar con error 403 Forbidden.
 */
export async function resetSubordinatePasswordAction(
  targetUserId: string,
  clusterId: string
): Promise<ResetPasswordResult> {
  try {
    if (!targetUserId || !clusterId) {
      return { success: false, error: 'Identificadores de usuario o clúster faltantes.' };
    }

    // 1. Validar sesión del actor autenticado
    const context = await getCurrentClusterContext('protected');
    const actorRole = context.role;
    const actorLevel = ROLE_HIERARCHY[actorRole] ?? 0;

    // Subordinados: Rechazar inmediatamente con 403 Forbidden
    if (actorLevel <= 1) {
      return {
        success: false,
        error: '403 Forbidden: No cuentas con privilegios administrativos para restablecer contraseñas.',
      };
    }

    // 2. Validar alcance territorial / tenant del actor
    const hasScope = await validateActorClusterScope(
      actorRole,
      context.clusterId,
      context.assignedClusters,
      context.tenantId,
      clusterId
    );

    if (!hasScope) {
      return {
        success: false,
        error: '403 Forbidden: No tienes autorización para operar sobre este clúster o privada.',
      };
    }

    // 3. Validar existencia del usuario destino
    let targetUser;
    try {
      const [u] = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
      targetUser = u;
    } catch (dbErr) {
      console.warn('[USER-LIFECYCLE] Advertencia DB al buscar usuario destino:', dbErr);
    }

    if (!targetUser) {
      return { success: false, error: 'El usuario destino no existe o no fue encontrado.' };
    }

    // 4. Determinar el rol del usuario destino y validar pertenencia al clúster + jerarquía estricta
    if (actorRole !== 'SUPERUSER') {
      const [inMemberships] = await db
        .select({ id: clusterMemberships.id })
        .from(clusterMemberships)
        .where(
          and(
            eq(clusterMemberships.userId, targetUserId),
            eq(clusterMemberships.clusterId, clusterId)
          )
        )
        .limit(1);
      const [inAssignments] = await db
        .select({ id: userAssignments.id })
        .from(userAssignments)
        .where(
          and(
            eq(userAssignments.userId, targetUserId),
            eq(userAssignments.clusterId, clusterId)
          )
        )
        .limit(1);
      if (!inMemberships && !inAssignments) {
        return {
          success: false,
          error: '403 Forbidden: El usuario destino no pertenece al clúster especificado.',
        };
      }
    }

    const targetRole = await resolveUserRoleInCluster(targetUserId, clusterId, actorRole);
    const effectiveActorCluster = actorRole === 'SUPERUSER' ? clusterId : clusterId;
    const isAllowed = canResetUserPassword(
      actorRole,
      targetRole,
      effectiveActorCluster,
      clusterId
    );

    if (!isAllowed) {
      return {
        success: false,
        error: `403 Forbidden: No tienes permisos jerárquicos suficientes (${actorRole} -> ${targetRole}) para restablecer la contraseña de este usuario.`,
      };
    }

    // 5. Generar contraseña temporal segura y legible: Qore-XXXX (4 dígitos)
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    const tempPassword = `Qore-${randomDigits}`;

    // 6. Hashear con bcrypt.hash(tempPassword, 12)
    const newHash = await bcrypt.hash(tempPassword, 12);

    // 7. Actualizar en Drizzle ORM
    await db
      .update(users)
      .set({
        passwordHash: newHash,
        mustChangePassword: true,
      })
      .where(eq(users.id, targetUserId));

    // 8. Revalidar rutas administrativas
    revalidatePath('/admin/residentes');
    revalidatePath('/admin/residentes/[id]', 'page');
    revalidatePath('/tenant/administradores');

    // 9. Despachar notificación por correo transaccional en segundo plano
    if (targetUser.email) {
      (async () => {
        let unitAddress = 'Privada Residencial';
        try {
          const [assignment] = await db
            .select({ unitNumber: units.unitNumber })
            .from(userAssignments)
            .innerJoin(units, eq(units.id, userAssignments.unitId))
            .where(
              and(
                eq(userAssignments.userId, targetUserId),
                eq(userAssignments.clusterId, clusterId)
              )
            )
            .limit(1);
          if (assignment?.unitNumber) {
            unitAddress = assignment.unitNumber;
          }
        } catch {}

        void sendWelcomeCredentialsEmail({
          to: targetUser.email,
          name: `${targetUser.firstName} ${targetUser.lastName}`.trim(),
          unitAddress,
          tempPassword,
        });
      })();
    }

    return {
      success: true,
      tempPassword,
    };
  } catch (error) {
    console.error('[USER-LIFECYCLE] Excepción en resetSubordinatePasswordAction:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error inesperado al restablecer contraseña.',
    };
  }
}

/**
 * Modifica el estatus activo/inactivo (soft-delete o reactivación) de una cuenta subordinada.
 *
 * REGLA DE INTEGRIDAD CRÍTICA:
 * NUNCA ejecutar DELETE físico en la tabla `users` debido a relaciones ON DELETE RESTRICT
 * con `financial_audit_logs`. Todo borrado o baja se gestiona vía soft-delete (is_active = false).
 *
 * @param targetUserId ID del usuario a modificar
 * @param clusterId ID del clúster operativo
 * @param setActive true para reactivar (is_active = true), false para desactivar (is_active = false)
 */
export async function toggleUserStatusAction(
  targetUserId: string,
  clusterId: string,
  setActive: boolean
): Promise<UserLifecycleResult> {
  try {
    if (!targetUserId || !clusterId) {
      return { success: false, error: 'Identificadores de usuario o clúster faltantes.' };
    }

    // 1. Validar sesión del actor autenticado
    const context = await getCurrentClusterContext('protected');
    const actorRole = context.role;
    const actorLevel = ROLE_HIERARCHY[actorRole] ?? 0;

    // Un actor no puede desactivarse o reactivarse a sí mismo
    if (context.userId === targetUserId) {
      return { success: false, error: 'No puedes modificar el estado de tu propia cuenta activa.' };
    }

    // Subordinados: Rechazar inmediatamente con 403 Forbidden
    if (actorLevel <= 1) {
      return {
        success: false,
        error: '403 Forbidden: No cuentas con privilegios administrativos para modificar el estado de usuarios.',
      };
    }

    // 2. Validar alcance territorial / tenant del actor
    const hasScope = await validateActorClusterScope(
      actorRole,
      context.clusterId,
      context.assignedClusters,
      context.tenantId,
      clusterId
    );

    if (!hasScope) {
      return {
        success: false,
        error: '403 Forbidden: No tienes autorización para operar sobre este clúster o privada.',
      };
    }

    // 3. Validar existencia del usuario destino
    let targetUser;
    try {
      const [u] = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
      targetUser = u;
    } catch (dbErr) {
      console.warn('[USER-LIFECYCLE] Advertencia DB al buscar usuario destino:', dbErr);
    }

    if (!targetUser) {
      return { success: false, error: 'El usuario destino no existe o no fue encontrado.' };
    }

    // 4. Validar pertenencia al clúster + jerarquía estricta
    if (actorRole !== 'SUPERUSER') {
      const [inMemberships] = await db
        .select({ id: clusterMemberships.id })
        .from(clusterMemberships)
        .where(
          and(
            eq(clusterMemberships.userId, targetUserId),
            eq(clusterMemberships.clusterId, clusterId)
          )
        )
        .limit(1);
      const [inAssignments] = await db
        .select({ id: userAssignments.id })
        .from(userAssignments)
        .where(
          and(
            eq(userAssignments.userId, targetUserId),
            eq(userAssignments.clusterId, clusterId)
          )
        )
        .limit(1);
      if (!inMemberships && !inAssignments) {
        return {
          success: false,
          error: '403 Forbidden: El usuario destino no pertenece al clúster especificado.',
        };
      }
    }

    const targetRole = await resolveUserRoleInCluster(targetUserId, clusterId, actorRole);
    const effectiveActorCluster = actorRole === 'SUPERUSER' ? clusterId : clusterId;
    const isAllowed = canManageUserLifecycle(
      actorRole,
      targetRole,
      effectiveActorCluster,
      clusterId
    );

    if (!isAllowed) {
      return {
        success: false,
        error: `403 Forbidden: No tienes permisos jerárquicos suficientes (${actorRole} -> ${targetRole}) para ${
          setActive ? 'reactivar' : 'desactivar'
        } a este usuario.`,
      };
    }

    // 5. Aplicar Soft-Delete lógico o Reactivación en la tabla users (NUNCA DELETE)
    await db
      .update(users)
      .set({
        isActive: setActive,
      })
      .where(eq(users.id, targetUserId));

    // 6. Revalidar rutas administrativas afectadas
    revalidatePath('/admin/residentes');
    revalidatePath('/admin/residentes/[id]', 'page');
    revalidatePath('/tenant/administradores');

    return {
      success: true,
      message: setActive
        ? 'La cuenta del usuario ha sido reactivada exitosamente.'
        : 'La cuenta del usuario ha sido desactivada exitosamente (soft-delete).',
    };
  } catch (error) {
    console.error('[USER-LIFECYCLE] Excepción en toggleUserStatusAction:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error inesperado al actualizar estado de la cuenta.',
    };
  }
}

/**
 * Conveniencia: alias para desactivar usuario (soft-delete)
 */
export async function deactivateUserAction(
  targetUserId: string,
  clusterId: string,
  _removeClusterMembershipOnly = false
): Promise<UserLifecycleResult> {
  return toggleUserStatusAction(targetUserId, clusterId, false);
}

/**
 * Conveniencia: alias para reactivar usuario
 */
export async function reactivateUserAction(
  targetUserId: string,
  clusterId: string
): Promise<UserLifecycleResult> {
  return toggleUserStatusAction(targetUserId, clusterId, true);
}
