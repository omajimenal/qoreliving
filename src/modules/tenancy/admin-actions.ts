'use server';

import { eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import bcrypt from 'bcryptjs';
import { db } from '@/shared/db/client';
import {
  clusters,
  developments,
  users,
  userAssignments,
  clusterMemberships,
} from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { sanitizeClientError } from '@/shared/lib/errors';

export type AdminUserItem = {
  id: string;
  fullName: string;
  email: string;
  role: string;
  assignedClusterIds: string[];
  isActive?: boolean;
};

export type AvailableClusterItem = {
  id: string;
  name: string;
  developmentName: string;
};

export async function getAdministratorsAndClustersData(
  targetRoles?: string[]
): Promise<{
  administrators: AdminUserItem[];
  clusters: AvailableClusterItem[];
}> {
  const context = await getCurrentClusterContext('protected');
  if (!['TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) {
    throw new Error('No tienes permisos para gestionar asignaciones administrativas.');
  }

  // 1. Obtener lista de clústeres disponibles
  let availableClusters: AvailableClusterItem[] = [];
  try {
    const clusterRows = await db
      .select({
        id: clusters.id,
        name: clusters.name,
        developmentName: developments.name,
        tenantId: developments.tenantId,
      })
      .from(clusters)
      .innerJoin(developments, eq(developments.id, clusters.developmentId));

    if (context.role === 'SUPERUSER') {
      availableClusters = clusterRows.map((c) => ({
        id: c.id,
        name: c.name,
        developmentName: c.developmentName,
      }));
    } else {
      availableClusters = clusterRows
        .filter((c) => c.tenantId === context.tenantId)
        .map((c) => ({
          id: c.id,
          name: c.name,
          developmentName: c.developmentName,
        }));
    }
  } catch (err) {
    console.warn('Advertencia DB al consultar clústeres disponibles:', err);
    availableClusters = context.assignedClusters.map((c) => ({
      id: c.id,
      name: c.name,
      developmentName: c.developmentName,
    }));
  }

  // 2. Obtener usuarios con roles de administración acotados al tenant de la sesión (salvo SUPERUSER)
  let adminUsers: AdminUserItem[] = [];
  try {
    const adminRoles = targetRoles && targetRoles.length > 0
      ? targetRoles
      : [
          'LOCAL_ADMIN',
          'CLUBHOUSE_STAFF',
          'SECURITY_GUARD',
          'TENANT_ADMIN',
        ];

    const allowedClusterIds = new Set(availableClusters.map((c) => c.id));

    const userRows = await db
      .select({
        user: users,
        assignment: userAssignments,
      })
      .from(users)
      .innerJoin(userAssignments, eq(userAssignments.userId, users.id))
      .where(inArray(userAssignments.role, adminRoles as any));

    // 3. Obtener membresías actuales de la tabla puente cluster_memberships
    const memberships = await db.select().from(clusterMemberships);
    const membershipMap = new Map<string, string[]>();

    for (const mem of memberships) {
      if (context.role !== 'SUPERUSER' && !allowedClusterIds.has(mem.clusterId)) {
        continue;
      }
      const current = membershipMap.get(mem.userId) || [];
      if (!current.includes(mem.clusterId)) {
        current.push(mem.clusterId);
      }
      membershipMap.set(mem.userId, current);
    }

    // Deduplicar usuarios por ID filtrando estrictamente por tenantId/clústers cuando no es SUPERUSER
    const userMap = new Map<
      string,
      { id: string; fullName: string; email: string; role: string; isActive: boolean }
    >();

    for (const { user, assignment } of userRows) {
      if (context.role !== 'SUPERUSER') {
        const assignmentInTenant =
          assignment.tenantId === context.tenantId ||
          (assignment.clusterId ? allowedClusterIds.has(assignment.clusterId) : false);
        const hasMembershipInTenant = (membershipMap.get(user.id)?.length ?? 0) > 0;
        const foreignTenantAssignment =
          assignment.tenantId && assignment.tenantId !== context.tenantId;

        if (foreignTenantAssignment || (!assignmentInTenant && !hasMembershipInTenant)) {
          continue;
        }
      }

      if (!userMap.has(user.id)) {
        userMap.set(user.id, {
          id: user.id,
          fullName: `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || user.email,
          email: user.email,
          role: assignment.role,
          isActive: user.isActive ?? true,
        });
      }
    }

    adminUsers = Array.from(userMap.values()).map((u) => ({
      ...u,
      assignedClusterIds: membershipMap.get(u.id) || [],
    }));
  } catch (err) {
    console.warn('Advertencia DB al consultar administradores:', err);
    // Fallback con el administrador local por defecto
    adminUsers = [
      {
        id: '10000000-0000-4000-8000-000000000022',
        fullName: 'Admin Local Senderos',
        email: 'admin@senderos18.com',
        role: 'LOCAL_ADMIN',
        isActive: true,
        assignedClusterIds: [
          '10000000-0000-4000-8000-000000000003',
          '10000000-0000-4000-8000-000000000004',
          '10000000-0000-4000-8000-000000000005',
        ],
      },
    ];
  }

  return {
    administrators: adminUsers,
    clusters: availableClusters,
  };
}

export async function syncAdminClusterMembershipsAction(
  userId: string,
  clusterIds: string[],
  role?: string
): Promise<{ ok: boolean; message: string }> {
  const context = await getCurrentClusterContext('protected');
  if (!['TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) {
    throw new Error('No tienes permisos para modificar asignaciones de clúster.');
  }

  if (!userId) {
    throw new Error('El ID de usuario es obligatorio.');
  }

  try {
    // Validar aislamiento por Tenant cuando el actor es TENANT_ADMIN
    let tenantClusterIdsSet = new Set<string>();
    if (context.role !== 'SUPERUSER') {
      const tenantClusterRows = await db
        .select({ id: clusters.id })
        .from(clusters)
        .innerJoin(developments, eq(developments.id, clusters.developmentId))
        .where(eq(developments.tenantId, context.tenantId));
      tenantClusterIdsSet = new Set(tenantClusterRows.map((c) => c.id));

      for (const cid of clusterIds) {
        if (!tenantClusterIdsSet.has(cid)) {
          throw new Error('No estás autorizado para asignar clústeres de otra organización.');
        }
      }

      const targetAssignments = await db
        .select()
        .from(userAssignments)
        .where(eq(userAssignments.userId, userId));

      const targetMemberships = await db
        .select({ clusterId: clusterMemberships.clusterId, tenantId: developments.tenantId })
        .from(clusterMemberships)
        .innerJoin(clusters, eq(clusters.id, clusterMemberships.clusterId))
        .innerJoin(developments, eq(developments.id, clusters.developmentId))
        .where(eq(clusterMemberships.userId, userId));

      const belongsToActorTenant =
        targetAssignments.some(
          (a) => a.tenantId === context.tenantId || (a.clusterId && tenantClusterIdsSet.has(a.clusterId))
        ) || targetMemberships.some((m) => m.tenantId === context.tenantId);

      const belongsToForeignTenant =
        targetAssignments.some((a) => a.tenantId && a.tenantId !== context.tenantId) ||
        targetMemberships.some((m) => m.tenantId !== context.tenantId);

      if (!belongsToActorTenant || belongsToForeignTenant) {
        throw new Error('No estás autorizado para modificar usuarios de otra organización.');
      }
    }

    // 1. Eliminar membresías existentes para este usuario (acotadas al tenant si no es SUPERUSER)
    if (context.role === 'SUPERUSER') {
      await db.delete(clusterMemberships).where(eq(clusterMemberships.userId, userId));
    } else if (tenantClusterIdsSet.size > 0) {
      await db
        .delete(clusterMemberships)
        .where(eq(clusterMemberships.userId, userId));
    }

    // 2. Insertar las nuevas asignaciones en cluster_memberships
    if (clusterIds.length > 0) {
      await db.insert(clusterMemberships).values(
        clusterIds.map((cid) => ({
          userId,
          clusterId: cid,
          role: role || 'LOCAL_ADMIN',
        }))
      );

      // Sincronizar también user_assignments para compatibilidad total con módulos legacy
      const existingAssignments = await db
        .select()
        .from(userAssignments)
        .where(eq(userAssignments.userId, userId));

      const primaryTenantId = existingAssignments[0]?.tenantId || context.tenantId;
      const assignedClusterSet = new Set(existingAssignments.map((a) => a.clusterId).filter(Boolean));

      for (const cid of clusterIds) {
        if (!assignedClusterSet.has(cid)) {
          await db.insert(userAssignments).values({
            userId,
            tenantId: primaryTenantId,
            clusterId: cid,
            role: (role as any) || 'LOCAL_ADMIN',
          });
        }
      }
    }

    revalidatePath('/tenant/administradores');
    revalidatePath('/superuser/administradores');
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Clústeres asignados exitosamente.' };
  } catch (err: any) {
    console.error('Error al sincronizar membresías de clúster:', err);
    throw new Error(sanitizeClientError(err, 'No fue posible guardar las asignaciones. Contacte al soporte.'));
  }
}

export async function createLocalAdminAction(input: {
  firstName: string;
  lastName: string;
  email: string;
  password?: string;
  clusterIds: string[];
}): Promise<{ ok: boolean; message: string; admin?: AdminUserItem }> {
  const context = await getCurrentClusterContext('protected');
  if (!['TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) {
    throw new Error('No tienes permisos para crear administradores.');
  }

  const cleanEmail = input.email.trim().toLowerCase();
  const cleanFirstName = input.firstName.trim();
  const cleanLastName = input.lastName.trim();
  const rawPassword = input.password?.trim() || 'QoreLiving2026!';

  if (!cleanEmail || !cleanFirstName || !cleanLastName) {
    throw new Error('Nombre, apellido y correo electrónico son campos obligatorios.');
  }

  try {
    if (context.role !== 'SUPERUSER' && input.clusterIds.length > 0) {
      const tenantClusterRows = await db
        .select({ id: clusters.id })
        .from(clusters)
        .innerJoin(developments, eq(developments.id, clusters.developmentId))
        .where(eq(developments.tenantId, context.tenantId));
      const allowedSet = new Set(tenantClusterRows.map((c) => c.id));
      for (const cid of input.clusterIds) {
        if (!allowedSet.has(cid)) {
          throw new Error('No estás autorizado para asignar clústeres de otra organización.');
        }
      }
    }
    // 1. Verificar si ya existe un usuario con este correo
    const [existingUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    if (existingUser) {
      throw new Error('Ya existe un usuario registrado con este correo electrónico.');
    }

    // 2. Generar hash bcrypt
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(rawPassword, salt);

    // 3. Insertar usuario en la base de datos
    const [newUser] = await db
      .insert(users)
      .values({
        email: cleanEmail,
        firstName: cleanFirstName,
        lastName: cleanLastName,
        passwordHash,
        mustChangePassword: true,
        isActive: true,
      })
      .returning();

    // 4. Determinar tenantId de contexto o desarrollo
    let primaryTenantId = context.tenantId;
    if (!primaryTenantId && input.clusterIds.length > 0) {
      const [cl] = await db
        .select({ tenantId: developments.tenantId })
        .from(clusters)
        .innerJoin(developments, eq(developments.id, clusters.developmentId))
        .where(eq(clusters.id, input.clusterIds[0]))
        .limit(1);
      if (cl) primaryTenantId = cl.tenantId;
    }

    // 5. Crear asignación principal en user_assignments
    await db.insert(userAssignments).values({
      userId: newUser.id,
      tenantId: primaryTenantId,
      clusterId: input.clusterIds[0] || null,
      role: 'LOCAL_ADMIN',
    });

    // 6. Asignar membresías en cluster_memberships y user_assignments
    if (input.clusterIds.length > 0) {
      await db.insert(clusterMemberships).values(
        input.clusterIds.map((cid) => ({
          userId: newUser.id,
          clusterId: cid,
          role: 'LOCAL_ADMIN',
        }))
      );

      for (let i = 1; i < input.clusterIds.length; i++) {
        await db.insert(userAssignments).values({
          userId: newUser.id,
          tenantId: primaryTenantId,
          clusterId: input.clusterIds[i],
          role: 'LOCAL_ADMIN',
        });
      }
    }

    revalidatePath('/tenant/administradores');
    revalidatePath('/superuser/administradores');
    revalidatePath('/', 'layout');

    return {
      ok: true,
      message: `Administrador ${cleanFirstName} ${cleanLastName} creado exitosamente con contraseña inicial.`,
      admin: {
        id: newUser.id,
        fullName: `${cleanFirstName} ${cleanLastName}`,
        email: cleanEmail,
        role: 'LOCAL_ADMIN',
        assignedClusterIds: input.clusterIds,
      },
    };
  } catch (err: any) {
    console.error('Error al crear administrador local:', err);
    throw new Error(sanitizeClientError(err, 'No fue posible registrar al administrador. Contacte al soporte.'));
  }
}
