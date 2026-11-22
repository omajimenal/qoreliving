'use server';

import { and, eq } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { clusters, developments } from '@/shared/db/schema';
import {
  getCurrentClusterContext,
  switchActiveCluster as switchActiveClusterInternal,
  isDevFallbackAllowed,
  fallbackAdminContext,
} from '@/shared/lib/cluster-context';

export async function switchActiveClusterAction(
  targetClusterId: string
): Promise<{ ok: true; clusterId: string }> {
  const context = await getCurrentClusterContext('admin');

  // Reglas de Conmutación de Clúster:
  // - SUPERUSER: Puede conmutar a cualquier clúster en la plataforma.
  // - TENANT_ADMIN: Puede conmutar a clústeres pertenecientes a su organización/desarrollo.
  // - LOCAL_ADMIN: Puede conmutar si gestiona múltiples privadas y el destino está entre sus privadas asignadas o desarrollo.
  // - Habitantes (RESIDENT_OWNER, RESIDENT_TENANT) y staff operativo: Tienen su contexto fijado y restringido.
  if (
    context.role !== 'SUPERUSER' &&
    context.role !== 'TENANT_ADMIN' &&
    context.role !== 'LOCAL_ADMIN'
  ) {
    throw new Error('Acceso Denegado (403): Tu rol no tiene permisos para conmutar entre clústeres.');
  }

  // Verificación 1: Si el clúster está directamente en su lista de privadas asignadas
  const isDirectlyAssigned = context.assignedClusters.some((c) => c.id === targetClusterId);

  if (isDirectlyAssigned) {
    return switchActiveClusterInternal(targetClusterId);
  }

  // Verificación 2: Validación por jerarquía organizacional en Base de Datos
  if (context.role === 'SUPERUSER') {
    try {
      const [target] = await db
        .select({ id: clusters.id })
        .from(clusters)
        .where(eq(clusters.id, targetClusterId))
        .limit(1);

      if (!target && !isDevFallbackAllowed()) {
        throw new Error('Clúster no encontrado en la plataforma.');
      }
    } catch (err) {
      if (!isDevFallbackAllowed()) throw err;
    }
  } else if (context.role === 'TENANT_ADMIN') {
    try {
      const [target] = await db
        .select({ id: clusters.id })
        .from(clusters)
        .innerJoin(developments, eq(developments.id, clusters.developmentId))
        .where(and(eq(clusters.id, targetClusterId), eq(developments.tenantId, context.tenantId)))
        .limit(1);

      if (!target && !isDevFallbackAllowed()) {
        throw new Error('Acceso Denegado (403): El clúster seleccionado no pertenece a tu organización.');
      }
    } catch (dbErr) {
      if (!isDevFallbackAllowed()) {
        throw dbErr instanceof Error ? dbErr : new Error('Error al verificar clúster en base de datos.');
      }
    }
  } else if (context.role === 'LOCAL_ADMIN') {
    let isSameOrg = false;
    try {
      const [target] = await db
        .select({ id: clusters.id })
        .from(clusters)
        .innerJoin(developments, eq(developments.id, clusters.developmentId))
        .where(and(eq(clusters.id, targetClusterId), eq(developments.tenantId, context.tenantId)))
        .limit(1);
      if (target) isSameOrg = true;
    } catch {
      if (isDevFallbackAllowed() && fallbackAdminContext.assignedClusters.some((c) => c.id === targetClusterId)) {
        isSameOrg = true;
      }
    }

    if (!isSameOrg && !isDevFallbackAllowed()) {
      throw new Error('Acceso Denegado (403): No estás asignado a la privada seleccionada.');
    }
  }

  return switchActiveClusterInternal(targetClusterId);
}

export async function switchActiveCluster(clusterId: string): Promise<{ ok: true; clusterId: string }> {
  return switchActiveClusterAction(clusterId);
}

