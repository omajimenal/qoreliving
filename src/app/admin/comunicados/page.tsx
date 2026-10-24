import { desc, eq, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { announcements, clusters, units, users } from '@/shared/db/schema';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { AppShell } from '@/shared/components/AppShell';
import { ComunicadosClient } from './comunicados-client';

export const dynamic = 'force-dynamic';

export default async function AdminComunicadosPage() {
  const context = await requireFinanceAdminContext(true);

  let clusterName = 'Senderos Mz 18 Lt 1';
  let unitRows: Array<{ id: string; unitNumber: string; currentBalance: string }> = [];
  let historyRows: Array<{
    id: string;
    title: string;
    message: string;
    scopeLevel: any;
    category: string;
    priority: string;
    actionUrl: string | null;
    createdAt: Date;
    senderName: string;
  }> = [];

  try {
    const [clusterResult, unitsResult, historyResult] = await Promise.all([
      db
        .select({ name: clusters.name })
        .from(clusters)
        .where(eq(clusters.id, context.clusterId))
        .limit(1),
      db
        .select({
          id: units.id,
          unitNumber: units.unitNumber,
          currentBalance: units.currentBalance,
        })
        .from(units)
        .where(eq(units.clusterId, context.clusterId))
        .orderBy(units.unitNumber),
      db
        .select({
          id: announcements.id,
          title: announcements.title,
          message: announcements.message,
          scopeLevel: announcements.scopeLevel,
          category: announcements.category,
          priority: announcements.priority,
          actionUrl: announcements.actionUrl,
          createdAt: announcements.createdAt,
          senderName: sql<string>`coalesce(${users.firstName} || ' ' || ${users.lastName}, 'Administrador')`,
        })
        .from(announcements)
        .leftJoin(users, eq(announcements.senderUserId, users.id))
        .where(eq(announcements.targetClusterId, context.clusterId))
        .orderBy(desc(announcements.createdAt))
        .limit(30),
    ]);

    if (clusterResult[0]?.name) clusterName = clusterResult[0].name;
    unitRows = unitsResult;
    historyRows = historyResult;
  } catch (err) {
    console.warn('Advertencia DB en /admin/comunicados:', err);
  }

  return (
    <AppShell context={context}>
      <main className="mx-auto max-w-5xl space-y-6 pb-16">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">
            QoreLiving · Comunicación y Alertas
          </p>
          <h1 className="mt-1 text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900">
            Centro de Comunicados
          </h1>
          <p className="mt-1 text-xs md:text-sm text-slate-500">
            Emisión de avisos en cascada, notificaciones directas por casa y alertas Web Push para {clusterName}.
          </p>
        </header>

        <ComunicadosClient
          clusterId={context.clusterId}
          clusterName={clusterName}
          units={unitRows}
          initialHistory={historyRows}
        />
      </main>
    </AppShell>
  );
}
