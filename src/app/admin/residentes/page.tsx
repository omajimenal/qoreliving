import { getClusterSettings, getClusterUnitsWithResidents } from '@/modules/residents/actions';
import { ResidentsView } from '@/modules/residents/residents-view';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';

export const dynamic = 'force-dynamic';

export default async function AdminResidentsPage() {
  const context = await requireFinanceAdminContext(true);
  const [residents, settings] = await Promise.all([
    getClusterUnitsWithResidents(context.clusterId),
    getClusterSettings(context.clusterId),
  ]);

  return (
    <main className="mx-auto max-w-7xl">
      <ResidentsView
        residents={residents}
        clusterName={settings.clusterName || 'Senderos Mz 18 Lt 1'}
        totalHousesProjected={settings.totalHousesInCluster}
        currentUserRole={context.role}
        currentUserClusterId={context.clusterId}
      />
    </main>
  );
}
