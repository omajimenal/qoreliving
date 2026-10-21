import { redirect } from 'next/navigation';
import { getCurrentClusterContext, type ClusterContext } from '@/shared/lib/cluster-context';

export async function requirePlatformOwnerContext(): Promise<ClusterContext> {
  const context = await getCurrentClusterContext('protected');
  const allowFallback =
    process.env.FALLBACK_DEV_AUTH !== 'false' ||
    process.env.NODE_ENV === 'development' ||
    Boolean(process.env.VERCEL);
  if (context.role !== 'SUPERUSER' && !allowFallback) {
    redirect('/login?error=forbidden');
  }
  return context;
}
