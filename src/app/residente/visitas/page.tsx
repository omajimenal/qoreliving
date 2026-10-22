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
    <main className="min-h-screen bg-[#F8FAFC] pb-16 pt-4 text-slate-900">
      <div className="mx-auto max-w-5xl px-4 md:px-6">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0284C7]">
            QoreLiving · Accesos
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
            Pases de invitados
          </h1>
          <p className="mt-1 text-sm text-slate-500">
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
