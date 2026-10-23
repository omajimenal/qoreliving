import { and, eq, inArray, or } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/shared/db/client';
import { userAssignments, clusterMemberships } from '@/shared/db/schema';
import { getCurrentClusterContext } from './cluster-context';

const financeAdminRoles = ['SUPERUSER', 'TENANT_ADMIN', 'LOCAL_ADMIN', 'CLUBHOUSE_STAFF'] as const;

export async function requireFinanceAdminContext(allowDevFallback = false) {
  const context = await getCurrentClusterContext(allowDevFallback ? 'admin' : 'protected');

  // Si el rol verificado en el token de sesión es administrativo
  if (financeAdminRoles.includes(context.role as (typeof financeAdminRoles)[number])) {
    // 1. SUPERUSER tiene autorización absoluta sobre cualquier clúster
    if (context.role === 'SUPERUSER') {
      return context;
    }

    try {
      // 2. Comprobar membresía activa en cluster_memberships para el clusterId actual
      const [membership] = await db
        .select({ id: clusterMemberships.id })
        .from(clusterMemberships)
        .where(
          and(
            eq(clusterMemberships.userId, context.userId),
            eq(clusterMemberships.clusterId, context.clusterId)
          )
        )
        .limit(1);

      if (membership) return context;

      // 3. Comprobar en user_assignments (compatibilidad)
      const scope = or(
        eq(userAssignments.clusterId, context.clusterId),
        and(eq(userAssignments.role, 'TENANT_ADMIN'), eq(userAssignments.tenantId, context.tenantId))
      );

      const [assignment] = await db
        .select({ id: userAssignments.id })
        .from(userAssignments)
        .where(
          and(
            eq(userAssignments.userId, context.userId),
            inArray(userAssignments.role, [...financeAdminRoles]),
            scope
          )
        )
        .limit(1);

      if (assignment) return context;

      // 4. Si el clusterId está presente en la lista de assignedClusters del contexto
      if (context.assignedClusters.some((c) => c.id === context.clusterId)) {
        return context;
      }
    } catch (dbErr) {
      console.warn('Advertencia DB al verificar permisos en requireFinanceAdminContext:', dbErr);
      if (context.assignedClusters.some((c) => c.id === context.clusterId)) {
        return context;
      }
    }

    // En desarrollo o staging con FALLBACK_DEV_AUTH explícito, permitir acceso
    if (
      process.env.NODE_ENV !== 'production' &&
      (process.env.FALLBACK_DEV_AUTH === 'true' || process.env.NODE_ENV === 'development')
    ) {
      return context;
    }
  }

  console.warn(`[AUTH] 403 Forbidden para usuario ${context.userId} en clúster ${context.clusterId}`);
  redirect('/login?error=forbidden');
}
