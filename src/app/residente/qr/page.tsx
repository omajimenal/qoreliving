import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { clusters, maintenanceInvoices, units } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { ensureCurrentMonthInvoiceForUnit } from '@/modules/finance/billing-service';
import { generateResidentDynamicQR, getResidentVisitorPasses } from '@/modules/access-control/qr';
import { ResidentQrHub } from '@/modules/access-control/resident-qr-hub';

export const dynamic = 'force-dynamic';

export default async function ResidentQrPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string; nuevo?: string }>;
}) {
  const params = (await searchParams) ?? {};
  const context = await getCurrentClusterContext('resident');
  if (!context.unitId) return <main className="p-6 text-slate-400 dark:text-slate-500">Tu usuario no tiene una unidad asignada.</main>;
  let unitNumber = 'Casa 01';
  let clusterName = 'Senderos Mz 18 Lt 1';
  let currentBalance = '0.00';
  let isSolvent = true;

  try {
    await ensureCurrentMonthInvoiceForUnit(context.unitId, context.clusterId);

    const [row] = await db
      .select({
        unit: units,
        cluster: clusters,
        balance: sql<string>`coalesce(sum(case when ${maintenanceInvoices.status} in ('PENDING', 'OVERDUE') then ${maintenanceInvoices.amount} else 0 end), 0)`,
        overdueCount: sql<number>`count(case when ${maintenanceInvoices.status} = 'OVERDUE' or (${maintenanceInvoices.status} = 'PENDING' and (${maintenanceInvoices.dueDate}::date + (coalesce(${clusters.graceDays}, 0) * interval '1 day'))::date < (CURRENT_TIMESTAMP AT TIME ZONE 'America/Mexico_City')::date) then 1 end)::int`,
      })
      .from(units)
      .innerJoin(clusters, eq(clusters.id, units.clusterId))
      .leftJoin(maintenanceInvoices, eq(maintenanceInvoices.unitId, units.id))
      .where(and(eq(units.id, context.unitId), eq(units.clusterId, context.clusterId)))
      .groupBy(units.id, clusters.id)
      .limit(1);

    if (row) {
      unitNumber = row.unit.unitNumber;
      clusterName = row.cluster.name;
      currentBalance = Math.max(Number(row.balance), Number(row.unit.currentBalance)).toFixed(2);
      const hasOverdue = Number(row.overdueCount ?? 0) > 0;
      isSolvent = row.unit.solvencyStatus === 'SOLVENT' && !hasOverdue;
    }
  } catch (err) {
    console.warn('Advertencia DB al consultar unidad para QR (usando valores por defecto):', err);
  }

  const token = await generateResidentDynamicQR(context.unitId, context.userId);
  const initialPasses = await getResidentVisitorPasses(context.unitId);

  return (
    <ResidentQrHub
      unitId={context.unitId}
      userId={context.userId}
      residentName={context.displayName}
      unitNumber={unitNumber}
      clusterName={clusterName}
      isSolvent={isSolvent}
      currentBalance={currentBalance}
      initialToken={token}
      initialPasses={initialPasses}
      defaultTab={params.tab === 'pases' ? 'pases' : 'carnet'}
      openCreateOnMount={params.nuevo === '1'}
    />
  );
}

