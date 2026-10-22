import { and, eq, inArray, or } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db } from '@/shared/db/client';
import { userAssignments } from '@/shared/db/schema';
import { getCurrentClusterContext } from './cluster-context';

const financeAdminRoles = ['SUPERUSER', 'TENANT_ADMIN', 'LOCAL_ADMIN'] as const;

export async function requireFinanceAdminContext(allowDevFallback = false) {
  const context = await getCurrentClusterContext(allowDevFallback ? 'admin' : 'protected');

  // Si el rol verificado en el token de sesión ya es administrativo
  if (financeAdminRoles.includes(context.role as (typeof financeAdminRoles)[number])) {
    try {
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
    } catch (dbErr) {
      console.warn('Advertencia DB al verificar permisos en userAssignments (usando rol de sesión):', dbErr);
    }

    // En desarrollo o staging con FALLBACK_DEV_AUTH explícito, permitimos el acceso basado en el rol verificado del JWT
    if (process.env.NODE_ENV !== 'production' && (process.env.FALLBACK_DEV_AUTH === 'true' || process.env.NODE_ENV === 'development')) {
      return context;
    }
  }

  redirect('/login?error=forbidden');
}
