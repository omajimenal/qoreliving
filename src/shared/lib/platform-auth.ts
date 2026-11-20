import { redirect } from 'next/navigation';
import { getCurrentClusterContext, isDevFallbackAllowed, type ClusterContext } from '@/shared/lib/cluster-context';

export async function requirePlatformOwnerContext(): Promise<ClusterContext> {
  const context = await getCurrentClusterContext('protected');
  if (context.role !== 'SUPERUSER' && !isDevFallbackAllowed()) {
    redirect('/login?error=forbidden');
  }
  return context;
}

export async function requireTenantOrPlatformContext(): Promise<ClusterContext> {
  const context = await getCurrentClusterContext('protected');
  if (!['SUPERUSER', 'TENANT_ADMIN'].includes(context.role) && !isDevFallbackAllowed()) {
    redirect('/login?error=forbidden');
  }
  return context;
}
