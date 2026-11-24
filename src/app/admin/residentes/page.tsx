import {
  getClusterSettings,
  getClusterUnitsWithResidents,
  type ResidentItem,
  type ClusterSettings,
} from '@/modules/residents/actions';
import { ResidentsView } from '@/modules/residents/residents-view';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';

export const dynamic = 'force-dynamic';

export default async function AdminResidentsPage() {
  const context = await requireFinanceAdminContext(true);

  let residents: ResidentItem[] = [];
  let settings: ClusterSettings = {
    clusterId: context.clusterId,
    clusterName: 'Senderos Mz 18 Lt 1',
    totalHousesInCluster: 30,
    maintenanceFee: '850.00',
    dueDay: 10,
    graceDays: 0,
    developmentName: 'Los Héroes Tecámac',
  };

  try {
    const [residentsData, settingsData] = await Promise.all([
      getClusterUnitsWithResidents(context.clusterId),
      getClusterSettings(context.clusterId),
    ]);
    residents = residentsData;
    settings = settingsData;
  } catch (error) {
    console.error('Error defensivo al cargar /admin/residentes:', error);
  }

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
