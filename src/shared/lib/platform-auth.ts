import { redirect } from 'next/navigation';
import { getCurrentClusterContext, type ClusterContext } from '@/shared/lib/cluster-context';

export async function requirePlatformOwnerContext(): Promise<ClusterContext> {
  const context = await getCurrentClusterContext('protected');
  const allowFallback =
    process.env.NODE_ENV !== 'production' &&
    (process.env.FALLBACK_DEV_AUTH === 'true' || process.env.NODE_ENV === 'development');
  if (context.role !== 'SUPERUSER' && !allowFallback) {
    redirect('/login?error=forbidden');
  }
  return context;
}

export async function requireTenantOrPlatformContext(): Promise<ClusterContext> {
  const context = await getCurrentClusterContext('protected');
  const allowFallback =
    process.env.NODE_ENV !== 'production' &&
    (process.env.FALLBACK_DEV_AUTH === 'true' || process.env.NODE_ENV === 'development');
  if (!['SUPERUSER', 'TENANT_ADMIN'].includes(context.role) && !allowFallback) {
    redirect('/login?error=forbidden');
  }
  return context;
}
