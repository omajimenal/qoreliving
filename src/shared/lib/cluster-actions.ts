'use server';

import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { clusterMemberships, userAssignments } from '@/shared/db/schema';
import {
  getCurrentClusterContext,
  switchActiveCluster as switchActiveClusterInternal,
} from '@/shared/lib/cluster-context';

const adminRoles = ['LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'] as const;

export async function switchActiveClusterAction(
  targetClusterId: string
): Promise<{ ok: true; clusterId: string }> {
  const context = await getCurrentClusterContext('protected');

  let isAuthorized = context.role === 'SUPERUSER';

  if (!isAuthorized) {
    // 1. Validar si el cluster está presente en assignedClusters con rol administrativo
    const matchingAssigned = context.assignedClusters.find((c) => c.id === targetClusterId);
    if (matchingAssigned && adminRoles.includes(matchingAssigned.role as any)) {
      isAuthorized = true;
    }
  }

  if (!isAuthorized) {
    // 2. Validar directamente en cluster_memberships con roles administrativos
    try {
      const [membership] = await db
        .select({ id: clusterMemberships.id, role: clusterMemberships.role })
        .from(clusterMemberships)
        .where(
          and(
            eq(clusterMemberships.userId, context.userId),
            eq(clusterMemberships.clusterId, targetClusterId)
          )
        )
        .limit(1);

      if (membership && adminRoles.includes(membership.role as any)) {
        isAuthorized = true;
      }
    } catch (err) {
      console.warn('Advertencia DB al validar membresía en switchActiveClusterAction:', err);
    }
  }

  if (!isAuthorized) {
    // 3. Validar en user_assignments para compatibilidad legacy
    try {
      const [assignment] = await db
        .select({ id: userAssignments.id })
        .from(userAssignments)
        .where(
          and(
            eq(userAssignments.userId, context.userId),
            eq(userAssignments.clusterId, targetClusterId),
            inArray(userAssignments.role, [...adminRoles])
          )
        )
        .limit(1);

      if (assignment) {
        isAuthorized = true;
      }
    } catch (err) {
      console.warn('Advertencia DB al validar user_assignments en switchActiveClusterAction:', err);
    }
  }

  if (!isAuthorized) {
    throw new Error('Acceso Restringido (403): Tu usuario no cuenta con privilegios administrativos para este clúster.');
  }

  return switchActiveClusterInternal(targetClusterId);
}

export async function switchActiveCluster(clusterId: string): Promise<{ ok: true; clusterId: string }> {
  return switchActiveClusterAction(clusterId);
}
