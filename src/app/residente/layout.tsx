import { AppShell } from '@/shared/components/AppShell';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';

export default async function ResidentLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const context = await getCurrentClusterContext('resident');
  return <AppShell context={context}>{children}</AppShell>;
}
