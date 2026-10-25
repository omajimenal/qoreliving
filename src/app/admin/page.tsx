import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { getLocalAdminDashboardData } from '@/modules/admin/dashboard-actions';
import { LocalAdminDashboardView } from '@/modules/admin/components/dashboard-view';

export const dynamic = 'force-dynamic';

export default async function AdminHubPage() {
  const context = await requireFinanceAdminContext(true);
  const data = await getLocalAdminDashboardData(context.clusterId);

  return <LocalAdminDashboardView data={data} role={context.role} />;
}
