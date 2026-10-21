import { redirect } from 'next/navigation';
import { getCurrentClusterContext, type ClusterContext } from '@/shared/lib/cluster-context';

export async function requirePlatformOwnerContext(): Promise<ClusterContext> {
  const context = await getCurrentClusterContext('protected');
  if (context.role !== 'SUPERUSER' && process.env.FALLBACK_DEV_AUTH !== 'true') {
    redirect('/login?error=forbidden');
  }
  return context;
}
