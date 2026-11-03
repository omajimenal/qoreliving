import { desc, eq } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { announcements, notifications } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { ResidentAnnouncementsHistory } from '@/modules/residents/portal/announcements-history';
import type { ResidentAnnouncement } from '@/modules/residents/portal/announcements';

export const dynamic = 'force-dynamic';

export default async function ResidentAnnouncementsPage() {
  const context = await getCurrentClusterContext('resident');
  const activeCluster =
    context.assignedClusters.find((c) => c.id === context.clusterId) ??
    context.assignedClusters[0];
  const clusterName = context.clusterName || activeCluster?.name || 'Mi Privada';

  let items: ResidentAnnouncement[] = [];

  try {
    const rows = await db
      .select({
        id: notifications.id,
        title: notifications.title,
        message: notifications.message,
        actionUrl: notifications.actionUrl,
        category: notifications.category,
        isRead: notifications.isRead,
        createdAt: notifications.createdAt,
        priority: announcements.priority,
      })
      .from(notifications)
      .leftJoin(announcements, eq(announcements.id, notifications.announcementId))
      .where(eq(notifications.userId, context.userId))
      .orderBy(desc(notifications.createdAt))
      .limit(50);

    items = rows.map((row) => ({
      id: row.id,
      title: row.title,
      message: row.message,
      actionUrl: row.actionUrl,
      category: row.category,
      isRead: row.isRead,
      createdAt: row.createdAt ? row.createdAt.toISOString() : null,
      urgent: row.priority === 'URGENT' || row.priority === 'HIGH',
    }));
  } catch (err) {
    console.warn('Advertencia DB al consultar historial de comunicados del residente:', err);
  }

  return <ResidentAnnouncementsHistory initialItems={items} clusterName={clusterName} />;
}

