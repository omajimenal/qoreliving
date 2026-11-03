import { isRedirectError } from 'next/dist/client/components/redirect';
import { getCurrentClusterContext, type ClusterContext } from '@/shared/lib/cluster-context';

const RESIDENT_ROLES: ReadonlySet<string> = new Set(['RESIDENT_OWNER', 'RESIDENT_TENANT']);

/**
 * Contexto de sesión para Route Handlers. `getCurrentClusterContext` usa `redirect()` cuando no hay
 * sesión válida; aquí se traduce a `null` para responder 401 en lugar de redirigir una llamada API.
 */
export async function getApiSessionContext(route: 'resident' | 'protected' = 'protected'): Promise<ClusterContext | null> {
  try {
    return await getCurrentClusterContext(route);
  } catch (error) {
    if (isRedirectError(error)) return null;
    throw error;
  }
}

export function isResidentContext(context: ClusterContext): context is ClusterContext & { unitId: string } {
  return RESIDENT_ROLES.has(context.role) && Boolean(context.unitId);
}
