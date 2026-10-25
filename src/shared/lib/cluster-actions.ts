'use server';

import { and, eq } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { clusters, developments } from '@/shared/db/schema';
import {
  getCurrentClusterContext,
  switchActiveCluster as switchActiveClusterInternal,
} from '@/shared/lib/cluster-context';

export async function switchActiveClusterAction(
  targetClusterId: string
): Promise<{ ok: true; clusterId: string }> {
  const context = await getCurrentClusterContext('protected');

  // PRINCIPIO DE SEGURIDAD 2: Solo SUPERUSER y TENANT_ADMIN pueden conmutar de clúster
  // LOCAL_ADMIN, SECURITY_GUARD, CLUBHOUSE_STAFF, RESIDENT_OWNER tienen su contexto fijado y restringido
  if (context.role !== 'SUPERUSER' && context.role !== 'TENANT_ADMIN') {
    throw new Error('Acceso Denegado (403): Tu rol no tiene permisos para conmutar entre clústeres.');
  }

  if (context.role === 'SUPERUSER') {
    // SUPERUSER puede conmutar a cualquier clúster existente en la plataforma
    const [target] = await db
      .select({ id: clusters.id })
      .from(clusters)
      .where(eq(clusters.id, targetClusterId))
      .limit(1);

    if (!target) {
      throw new Error('Clúster no encontrado en la plataforma.');
    }
  } else if (context.role === 'TENANT_ADMIN') {
    // TENANT_ADMIN solo puede conmutar a clústeres pertenecientes a su desarrollo / organización
    const [target] = await db
      .select({ id: clusters.id })
      .from(clusters)
      .innerJoin(developments, eq(developments.id, clusters.developmentId))
      .where(and(eq(clusters.id, targetClusterId), eq(developments.tenantId, context.tenantId)))
      .limit(1);

    if (!target) {
      throw new Error('Acceso Denegado (403): El clúster seleccionado no pertenece a tu organización.');
    }
  }

  return switchActiveClusterInternal(targetClusterId);
}

export async function switchActiveCluster(clusterId: string): Promise<{ ok: true; clusterId: string }> {
  return switchActiveClusterAction(clusterId);
}

