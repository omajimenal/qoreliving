import { AppShell } from '@/shared/components/AppShell';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';

export const dynamic = 'force-dynamic';

export default async function CuentaLayout({ children }: { children: React.ReactNode }) {
  const context = await getCurrentClusterContext('protected');
  return <AppShell context={context}>{children}</AppShell>;
}
