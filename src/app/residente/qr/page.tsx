import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { clusters, maintenanceInvoices, units } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { generateResidentDynamicQR } from '@/modules/access-control/qr';
import { ResidentQrCard } from '@/modules/access-control/qr-card';

export const dynamic = 'force-dynamic';

export default async function ResidentQrPage() {
  const context = await getCurrentClusterContext('resident');
  if (!context.unitId) return <main className="p-6 text-slate-300">Tu usuario no tiene una unidad asignada.</main>;
  const [row] = await db.select({ unit: units, cluster: clusters, balance: sql<string>`coalesce(sum(case when ${maintenanceInvoices.status} in ('PENDING', 'OVERDUE') then ${maintenanceInvoices.amount} else 0 end), 0)` }).from(units).innerJoin(clusters, eq(clusters.id, units.clusterId)).leftJoin(maintenanceInvoices, eq(maintenanceInvoices.unitId, units.id)).where(and(eq(units.id, context.unitId), eq(units.clusterId, context.clusterId))).groupBy(units.id, clusters.id).limit(1);
  if (!row) return <main className="p-6 text-slate-300">No encontramos tu unidad.</main>;
  const currentBalance = Math.max(Number(row.balance), Number(row.unit.currentBalance)).toFixed(2);
  const isSolvent = row.unit.solvencyStatus === 'SOLVENT' && Number(currentBalance) <= 0;
  const token = await generateResidentDynamicQR(context.unitId, context.userId);
  return <ResidentQrCard unitId={context.unitId} userId={context.userId} residentName={context.displayName} unitNumber={row.unit.unitNumber} clusterName={row.cluster.name} isSolvent={isSolvent} currentBalance={currentBalance} initialToken={token} />;
}
