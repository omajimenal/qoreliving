import { AppShell } from '@/shared/components/AppShell';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const context = await requireFinanceAdminContext(true);
  return <AppShell context={context}>{children}</AppShell>;
}
