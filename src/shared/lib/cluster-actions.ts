'use server';

import { switchActiveCluster as switchActiveClusterInternal } from '@/shared/lib/cluster-context';

export async function switchActiveCluster(clusterId: string): Promise<{ ok: true; clusterId: string }> {
  return switchActiveClusterInternal(clusterId);
}
