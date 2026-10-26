import { redirect } from 'next/navigation';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AppShell } from '@/shared/components/AppShell';
import { getTodayAmenityCheckIns } from '@/modules/amenities/actions';
import { AmenityScanner } from '@/modules/amenities/amenity-scanner';

export const dynamic = 'force-dynamic';

export default async function ClubhouseScannerPage() {
  const context = await getCurrentClusterContext('protected');
  if (
    !['CLUBHOUSE_STAFF', 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER', 'STAFF'].includes(
      context.role
    )
  ) {
    redirect('/login?error=forbidden');
  }

  const activeCluster =
    context.assignedClusters.find((c) => c.id === context.clusterId) ??
    context.assignedClusters[0];
  const clusterName = context.clusterName || activeCluster?.name || 'Senderos Mz 18 Lt 1';

  const initialCheckIns = await getTodayAmenityCheckIns();

  return (
    <AppShell context={context}>
      <main className="mx-auto max-w-5xl space-y-6 pb-12">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">
            QoreLiving · Casa Club
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Validación de Acceso Casa Club
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Escanea el carnet dinámico del residente para verificar solvencia y reservaciones activas.
          </p>
        </div>

        <AmenityScanner clusterName={clusterName} initialCheckIns={initialCheckIns} />
      </main>
    </AppShell>
  );
}

