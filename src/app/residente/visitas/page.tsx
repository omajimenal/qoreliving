import { and, eq } from 'drizzle-orm';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { VisitorPassForm } from '@/modules/access-control/visitor-pass-form';
import { db } from '@/shared/db/client';
import { units } from '@/shared/db/schema';

export const dynamic = 'force-dynamic';

export default async function ResidentVisitsPage() {
  const context = await getCurrentClusterContext('resident');

  let clusterName = 'Senderos Mz 18 Lt 1';
  let developmentName = 'Los Héroes Tecámac';
  let unitNumber = 'Casa 01';

  try {
    const activeCluster =
      context.assignedClusters.find((c) => c.id === context.clusterId) ??
      context.assignedClusters[0];
    if (activeCluster) {
      clusterName = activeCluster.name;
      developmentName = activeCluster.developmentName;
    }

    const effectiveUnitId = context.unitId || '10000000-0000-4000-8000-000000000011';
    const [unit] = await db
      .select({ unitNumber: units.unitNumber })
      .from(units)
      .where(and(eq(units.id, effectiveUnitId), eq(units.clusterId, context.clusterId)))
      .limit(1);

    if (unit?.unitNumber) {
      unitNumber = unit.unitNumber;
    }
  } catch (err) {
    console.warn('Advertencia al consultar datos de unidad para pase de visitas:', err);
  }

  return (
    <main className="min-h-screen bg-transparent pb-24 pt-2 text-slate-900 dark:text-slate-100">
      <div className="mx-auto max-w-5xl px-3 sm:px-4 md:px-6">
        <div className="mb-6 px-1">
          <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 liquid-glass-subtle border border-emerald-500/20 text-[11px] font-bold uppercase tracking-[0.2em] text-[#00875a] dark:text-emerald-400 mb-2">
            <span>QoreLiving</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span>Accesos</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-4xl">
            Pases de invitados
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Genera un pase digital con código QR para autorizar el ingreso de tus visitantes en caseta de seguridad.
          </p>
        </div>

        <VisitorPassForm
          unitId={context.unitId ?? ''}
          defaultUnitNumber={unitNumber}
          defaultClusterName={clusterName}
          defaultDevelopmentName={developmentName}
          defaultHostName={context.displayName}
        />
      </div>
    </main>
  );
}
