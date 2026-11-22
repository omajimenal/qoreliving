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
        <header className="liquid-glass-elevated rounded-[2.25rem] p-6">
          <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 bg-blue-500/10 dark:bg-blue-500/20">
            Casa Club · Validación
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Validación de Acceso Casa Club
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Escanea el carnet dinámico del residente para verificar solvencia y reservaciones activas.
          </p>
        </header>

        <AmenityScanner clusterName={clusterName} initialCheckIns={initialCheckIns} />
      </main>
    </AppShell>
  );
}

