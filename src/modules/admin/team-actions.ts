'use server';

import bcrypt from 'bcryptjs';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/shared/db/client';
import {
  clusterMemberships,
  clusters,
  developments,
  userAssignments,
  users,
} from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { sanitizeClientError } from '@/shared/lib/errors';
import {
  resetSubordinatePasswordAction,
  toggleUserStatusAction,
  type ResetPasswordResult,
  type UserLifecycleResult,
} from './user-lifecycle-actions';

export type OperationalRole = 'SECURITY_GUARD' | 'CLUBHOUSE_STAFF';

export type OperationalTeamMember = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  role: OperationalRole;
  isActive: boolean;
  clusterId: string;
  clusterName: string;
  mustChangePassword: boolean;
  createdAt: Date;
};

/**
 * Obtiene el listado de personal operativo (Guardias y Staff de Amenidades)
 * asignado al clúster activo del administrador local o corporativo.
 */
export async function getClusterOperationalTeam(
  clusterIdParam?: string
): Promise<OperationalTeamMember[]> {
  const context = await getCurrentClusterContext('protected');
  const targetClusterId = clusterIdParam || context.clusterId;

  // Solo administradores locales, corporativos o superusuarios pueden ver al equipo operativo
  if (!['LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) {
    throw new Error('403 Forbidden: No tienes permisos para consultar el personal operativo.');
  }

  // Si es LOCAL_ADMIN, validar que sea su propio cluster o uno asignado
  if (
    context.role === 'LOCAL_ADMIN' &&
    targetClusterId !== context.clusterId &&
    !context.assignedClusters?.some((c) => c.id === targetClusterId)
  ) {
    throw new Error('403 Forbidden: No tienes acceso al equipo de otra privada.');
  }

  try {
    const operationalRoles: OperationalRole[] = ['SECURITY_GUARD', 'CLUBHOUSE_STAFF'];

    // Consultar asignaciones directas y enlazadas al clúster
    const rows = await db
      .select({
        user: users,
        role: userAssignments.role,
        clusterId: userAssignments.clusterId,
        clusterName: clusters.name,
      })
      .from(userAssignments)
      .innerJoin(users, eq(users.id, userAssignments.userId))
      .innerJoin(clusters, eq(clusters.id, userAssignments.clusterId))
      .where(
        and(
          eq(userAssignments.clusterId, targetClusterId),
          inArray(userAssignments.role, operationalRoles as any)
        )
      )
      .orderBy(desc(users.isActive), users.firstName);

    // Deduplicar por id de usuario
    const map = new Map<string, OperationalTeamMember>();
    for (const r of rows) {
      if (!map.has(r.user.id)) {
        map.set(r.user.id, {
          id: r.user.id,
          firstName: r.user.firstName,
          lastName: r.user.lastName,
          email: r.user.email,
          phone: r.user.phone,
          role: r.role as OperationalRole,
          isActive: r.user.isActive ?? true,
          clusterId: r.clusterId || targetClusterId,
          clusterName: r.clusterName,
          mustChangePassword: r.user.mustChangePassword,
          createdAt: new Date(),
        });
      }
    }

    return Array.from(map.values());
  } catch (error) {
    console.warn('Advertencia DB al obtener personal operativo:', error);
    return [];
  }
}

/**
 * Da de alta a un nuevo miembro del equipo operativo (Guardia de Caseta o Staff de Casa Club)
 * vinculado estrictamente al clúster activo del administrador.
 */
export async function createOperationalUserAction(input: {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: OperationalRole;
  password?: string;
}): Promise<{ ok: boolean; message: string; user?: OperationalTeamMember }> {
  const context = await getCurrentClusterContext('protected');

  // RBAC: Solo administradores locales, corporativos o superusuarios
  if (!['LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) {
    throw new Error('403 Forbidden: No cuentas con permisos para dar de alta personal operativo.');
  }

  // Validación estricta de rol permitido: NUNCA permitir escalar privilegios
  if (!['SECURITY_GUARD', 'CLUBHOUSE_STAFF'].includes(input.role)) {
    throw new Error('403 Forbidden: Solo se permite dar de alta personal con rol SECURITY_GUARD o CLUBHOUSE_STAFF.');
  }

  const cleanFirstName = input.firstName.trim();
  const cleanLastName = input.lastName.trim();
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanPhone = input.phone?.trim() || null;
  const rawPassword = input.password?.trim() || 'QoreLiving2026!';

  if (!cleanFirstName || !cleanLastName || !cleanEmail) {
    throw new Error('Nombre, apellido y correo electrónico son campos obligatorios.');
  }

  try {
    // 1. Verificar si ya existe un usuario con este correo
    const [existing] = await db
      .select({ id: users.id, firstName: users.firstName, lastName: users.lastName })
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    if (existing) {
      throw new Error(`Ya existe una cuenta registrada con el correo ${cleanEmail} (${existing.firstName} ${existing.lastName}).`);
    }

    // 2. Hashear contraseña temporal con bcrypt (cost 10)
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(rawPassword, salt);

    // 3. Insertar usuario con mustChangePassword = true
    const [newUser] = await db
      .insert(users)
      .values({
        firstName: cleanFirstName,
        lastName: cleanLastName,
        email: cleanEmail,
        phone: cleanPhone,
        passwordHash,
        isActive: true,
        mustChangePassword: true,
      })
      .returning();

    // 4. Asignar al clúster activo del administrador en user_assignments
    await db.insert(userAssignments).values({
      userId: newUser.id,
      clusterId: context.clusterId,
      tenantId: context.tenantId,
      role: input.role as any,
    });

    // 5. Asignar en cluster_memberships para navegación multi-cluster consistente
    await db.insert(clusterMemberships).values({
      userId: newUser.id,
      clusterId: context.clusterId,
      role: input.role,
    });

    // Obtener nombre del clúster para la respuesta
    const [cl] = await db
      .select({ name: clusters.name })
      .from(clusters)
      .where(eq(clusters.id, context.clusterId))
      .limit(1);

    revalidatePath('/admin/equipo');
    revalidatePath('/admin/configuracion');
    revalidatePath('/seguridad');
    revalidatePath('/clubhouse');

    return {
      ok: true,
      message: `${input.role === 'SECURITY_GUARD' ? 'Guardia' : 'Personal'} ${cleanFirstName} ${cleanLastName} dado de alta exitosamente con contraseña temporal.`,
      user: {
        id: newUser.id,
        firstName: newUser.firstName,
        lastName: newUser.lastName,
        email: newUser.email,
        phone: newUser.phone,
        role: input.role,
        isActive: true,
        clusterId: context.clusterId,
        clusterName: cl?.name || 'Privada',
        mustChangePassword: true,
        createdAt: new Date(),
      },
    };
  } catch (error: any) {
    console.error('Error al dar de alta personal operativo:', error);
    throw new Error(sanitizeClientError(error, 'No fue posible dar de alta al usuario operativo.'));
  }
}

/**
 * Activa o suspende el acceso de un guardia o personal de casa club subordinado.
 */
export async function toggleOperationalUserStatusAction(
  userId: string,
  setActive: boolean
): Promise<UserLifecycleResult> {
  const context = await getCurrentClusterContext('protected');
  return await toggleUserStatusAction(userId, context.clusterId, setActive);
}

/**
 * Restablece la contraseña temporal de un guardia o personal subordinado (Qore-XXXX).
 */
export async function resetOperationalUserPasswordAction(
  userId: string
): Promise<ResetPasswordResult> {
  const context = await getCurrentClusterContext('protected');
  return await resetSubordinatePasswordAction(userId, context.clusterId);
}
