import { redirect } from 'next/navigation';
import { AppShell } from '@/shared/components/AppShell';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';

export default async function SeguridadLayout({ children }: { children: React.ReactNode }) {
  const context = await getCurrentClusterContext('protected');
  if (
    !['SECURITY_GUARD', 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'].includes(
      context.role
    )
  ) {
    redirect('/login?error=forbidden');
  }
  return <AppShell context={context}>{children}</AppShell>;
}
