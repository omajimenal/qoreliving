'use server';

import { getCurrentClusterContext, switchActiveCluster as switchActiveClusterInternal } from '@/shared/lib/cluster-context';

export async function switchActiveClusterAction(targetClusterId: string): Promise<{ ok: true; clusterId: string }> {
  const context = await getCurrentClusterContext('protected');

  const isAuthorized =
    context.role === 'SUPERUSER' ||
    context.assignedClusters.some((c) => c.id === targetClusterId);

  if (!isAuthorized) {
    throw new Error('No tienes permisos para acceder o administrar este clúster.');
  }

  return switchActiveClusterInternal(targetClusterId);
}

export async function switchActiveCluster(clusterId: string): Promise<{ ok: true; clusterId: string }> {
  return switchActiveClusterAction(clusterId);
}
