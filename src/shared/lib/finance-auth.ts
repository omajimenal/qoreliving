import { and, eq, inArray, or } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/shared/db/client';
import { userAssignments } from '@/shared/db/schema';
import { getCurrentClusterContext } from './cluster-context';

const financeAdminRoles = ['SUPERUSER', 'TENANT_ADMIN', 'LOCAL_ADMIN'] as const;

export async function requireFinanceAdminContext(allowDevFallback = false) {
  const context = await getCurrentClusterContext(allowDevFallback ? 'admin' : 'protected');
  const scope = or(eq(userAssignments.clusterId, context.clusterId), and(eq(userAssignments.role, 'TENANT_ADMIN'), eq(userAssignments.tenantId, context.tenantId)));
  const [assignment] = await db.select({ id: userAssignments.id }).from(userAssignments).where(and(eq(userAssignments.userId, context.userId), inArray(userAssignments.role, [...financeAdminRoles]), scope)).limit(1);
  if (!assignment) redirect('/login?error=forbidden');
  return context;
}
