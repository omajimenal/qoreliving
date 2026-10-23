import { jwtVerify, SignJWT } from 'jose';
import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { and, eq, isNotNull } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { clusters, developments, userAssignments, clusterMemberships } from '@/shared/db/schema';
import { featureFlagsSchema, type FeatureFlags } from '@/shared/types/core';

export type SessionRole = 'SUPERUSER' | 'TENANT_ADMIN' | 'LOCAL_ADMIN' | 'RESIDENT_OWNER' | 'RESIDENT_TENANT' | 'CLUBHOUSE_STAFF' | 'SECURITY_GUARD';
export type AssignedCluster = { id: string; name: string; developmentName: string; tenantId: string; unitId?: string; role: SessionRole };
export type ClusterContext = {
  userId: string;
  tenantId: string;
  clusterId: string;
  unitId?: string;
  role: SessionRole;
  displayName: string;
  email: string;
  featureFlags: FeatureFlags;
  assignedClusters: AssignedCluster[];
  mustChangePassword?: boolean;
};

export function isDevFallbackAllowed(): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  return process.env.FALLBACK_DEV_AUTH === 'true' || process.env.NODE_ENV === 'development';
}

const developmentSecret = 'qoreliving-development-only-secret-change-me';
function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret) return secret;
  if (isDevFallbackAllowed()) {
    return developmentSecret;
  }
  return 'qoreliving-prod-session-fallback-secret-2026';
}

export async function getClusterContext(req: NextRequest): Promise<ClusterContext> {
  const authorization = req.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ')
    ? authorization.slice(7)
    : (req.cookies.get('qoreliving_session')?.value || req.cookies.get('qore_session')?.value);
  if (!token) throw new Error('Authenticated session is required');
  const { payload } = await jwtVerify(token, new TextEncoder().encode(getSessionSecret()));
  const userId = typeof payload.sub === 'string' ? payload.sub : undefined;
  const tenantId = typeof payload.tenant_id === 'string' ? payload.tenant_id : undefined;
  const clusterId = typeof payload.cluster_id === 'string' ? payload.cluster_id : undefined;
  const role = typeof payload.role === 'string' ? payload.role as SessionRole : undefined;
  const email = typeof payload.email === 'string' ? payload.email : undefined;
  const displayName = typeof payload.display_name === 'string' ? payload.display_name : email;
  if (!userId || !tenantId || !clusterId || !role || !email || !displayName) throw new Error('Session does not include a complete cluster context');
  const parsedFlags = featureFlagsSchema.safeParse(payload.feature_flags);
  if (!parsedFlags.success) throw new Error('Session contains invalid feature flags');
  const unitId = typeof payload.unit_id === 'string' ? payload.unit_id : undefined;
  const mustChangePassword = Boolean(payload.must_change_password);
  const assignedClusters = await getUserAssignedClusters(userId, clusterId, tenantId, role);
  return { userId, tenantId, clusterId, unitId, role, displayName, email, featureFlags: parsedFlags.data, assignedClusters, mustChangePassword };
}

export const ACTIVE_CLUSTER_COOKIE = 'qore_active_cluster_id';
export const LEGACY_ACTIVE_CLUSTER_COOKIE = 'qoreliving_active_cluster_id';
const fallbackFlags: FeatureFlags = { has_amenities: true, amenities_booking_system: true, has_security_booth: true, has_parcel_management: true, has_developer_warranty: true, enforce_solvency_for_qr: true, enable_voting_module: false };
export const fallbackAdminContext: ClusterContext = {
  userId: '10000000-0000-4000-8000-000000000022',
  tenantId: '10000000-0000-4000-8000-000000000001',
  clusterId: '10000000-0000-4000-8000-000000000003',
  role: 'LOCAL_ADMIN',
  displayName: 'Admin Local Senderos',
  email: 'admin@senderos18.com',
  featureFlags: fallbackFlags,
  assignedClusters: [
    {
      id: '10000000-0000-4000-8000-000000000003',
      name: 'Senderos Mz 18 Lt 1',
      developmentName: 'Los Héroes Tecámac',
      tenantId: '10000000-0000-4000-8000-000000000001',
      role: 'LOCAL_ADMIN',
    },
    {
      id: '10000000-0000-4000-8000-000000000004',
      name: 'Senderos Mz 18 Lt 2',
      developmentName: 'Los Héroes Tecámac',
      tenantId: '10000000-0000-4000-8000-000000000001',
      role: 'LOCAL_ADMIN',
    },
    {
      id: '10000000-0000-4000-8000-000000000005',
      name: 'Senderos Mz 23 Lt 1',
      developmentName: 'Los Héroes Tecámac',
      tenantId: '10000000-0000-4000-8000-000000000001',
      role: 'LOCAL_ADMIN',
    },
    {
      id: '160bb261-9e92-4877-89c7-166a27d05bc2',
      name: 'Senderos Mz 23 Lt 4',
      developmentName: 'Los Héroes Tecámac',
      tenantId: '10000000-0000-4000-8000-000000000001',
      role: 'LOCAL_ADMIN',
    },
    {
      id: '2f0a554a-3ba7-472e-9f13-22c355eec7c4',
      name: 'Senderos Mz 24 Lt 1',
      developmentName: 'Los Héroes Tecámac',
      tenantId: '10000000-0000-4000-8000-000000000001',
      role: 'LOCAL_ADMIN',
    },
  ],
};

export async function getUserAssignedClusters(
  userId: string,
  fallbackClusterId?: string,
  fallbackTenantId?: string,
  fallbackRole?: SessionRole
): Promise<AssignedCluster[]> {
  try {
    // Si el usuario es SUPERUSER, tiene visibilidad y acceso a todos los clústeres registrados
    if (fallbackRole === 'SUPERUSER') {
      const allClusters = await db
        .select({ cluster: clusters, developmentName: developments.name })
        .from(clusters)
        .leftJoin(developments, eq(developments.id, clusters.developmentId));

      if (allClusters.length > 0) {
        return allClusters.map(({ cluster, developmentName }) => ({
          id: cluster.id,
          name: cluster.name,
          developmentName: developmentName || 'Desarrollo Residencial',
          tenantId: fallbackTenantId ?? '10000000-0000-4000-8000-000000000001',
          role: 'SUPERUSER' as SessionRole,
        }));
      }
    }

    // Si el usuario es TENANT_ADMIN, tiene visibilidad y administración de todos los clústeres de su tenant
    if (fallbackRole === 'TENANT_ADMIN' && fallbackTenantId) {
      const tenantClusters = await db
        .select({ cluster: clusters, developmentName: developments.name })
        .from(clusters)
        .innerJoin(developments, eq(developments.id, clusters.developmentId))
        .where(eq(developments.tenantId, fallbackTenantId));

      if (tenantClusters.length > 0) {
        return tenantClusters.map(({ cluster, developmentName }) => ({
          id: cluster.id,
          name: cluster.name,
          developmentName: developmentName || 'Desarrollo Residencial',
          tenantId: fallbackTenantId,
          role: 'TENANT_ADMIN' as SessionRole,
        }));
      }
    }

    const clustersMap = new Map<string, AssignedCluster>();

    // 1. Consultar tabla puente cluster_memberships
    const membershipRows = await db
      .select({
        cluster: clusters,
        developmentName: developments.name,
        membership: clusterMemberships,
      })
      .from(clusterMemberships)
      .innerJoin(clusters, eq(clusters.id, clusterMemberships.clusterId))
      .leftJoin(developments, eq(developments.id, clusters.developmentId))
      .where(eq(clusterMemberships.userId, userId));

    for (const { cluster, developmentName, membership } of membershipRows) {
      clustersMap.set(cluster.id, {
        id: cluster.id,
        name: cluster.name,
        developmentName: developmentName || 'Desarrollo Residencial',
        tenantId: fallbackTenantId ?? '10000000-0000-4000-8000-000000000001',
        role: (membership.role as SessionRole) || fallbackRole || 'LOCAL_ADMIN',
      });
    }

    // 2. Combinar con user_assignments para compatibilidad legacy
    const assignmentRows = await db
      .select({ cluster: clusters, developmentName: developments.name, assignment: userAssignments })
      .from(userAssignments)
      .innerJoin(clusters, eq(clusters.id, userAssignments.clusterId))
      .leftJoin(developments, eq(developments.id, clusters.developmentId))
      .where(and(eq(userAssignments.userId, userId), isNotNull(userAssignments.clusterId)));

    for (const { cluster, developmentName, assignment } of assignmentRows) {
      if (!clustersMap.has(cluster.id)) {
        clustersMap.set(cluster.id, {
          id: cluster.id,
          name: cluster.name,
          developmentName: developmentName || 'Desarrollo Residencial',
          tenantId: assignment.tenantId ?? fallbackTenantId ?? '10000000-0000-4000-8000-000000000001',
          unitId: assignment.unitId ?? undefined,
          role: (assignment.role as SessionRole) || fallbackRole || 'LOCAL_ADMIN',
        });
      }
    }

    if (clustersMap.size > 0) {
      return Array.from(clustersMap.values());
    }
  } catch (err) {
    console.warn('Advertencia DB al obtener clusters asignados:', err);
  }

  // Fallback defensivo para que la sesión de usuario nunca quede huérfana de clúster
  return [
    {
      id: '10000000-0000-4000-8000-000000000003',
      name: 'Senderos Mz 18 Lt 1',
      developmentName: 'Los Héroes Tecámac',
      tenantId: fallbackTenantId ?? '10000000-0000-4000-8000-000000000001',
      role: fallbackRole ?? 'LOCAL_ADMIN',
    },
    {
      id: '10000000-0000-4000-8000-000000000004',
      name: 'Senderos Mz 18 Lt 2',
      developmentName: 'Los Héroes Tecámac',
      tenantId: fallbackTenantId ?? '10000000-0000-4000-8000-000000000001',
      role: fallbackRole ?? 'LOCAL_ADMIN',
    },
    {
      id: '10000000-0000-4000-8000-000000000005',
      name: 'Senderos Mz 23 Lt 1',
      developmentName: 'Los Héroes Tecámac',
      tenantId: fallbackTenantId ?? '10000000-0000-4000-8000-000000000001',
      role: fallbackRole ?? 'LOCAL_ADMIN',
    },
    {
      id: '160bb261-9e92-4877-89c7-166a27d05bc2',
      name: 'Senderos Mz 23 Lt 4',
      developmentName: 'Los Héroes Tecámac',
      tenantId: fallbackTenantId ?? '10000000-0000-4000-8000-000000000001',
      role: fallbackRole ?? 'LOCAL_ADMIN',
    },
    {
      id: '2f0a554a-3ba7-472e-9f13-22c355eec7c4',
      name: 'Senderos Mz 24 Lt 1',
      developmentName: 'Los Héroes Tecámac',
      tenantId: fallbackTenantId ?? '10000000-0000-4000-8000-000000000001',
      role: fallbackRole ?? 'LOCAL_ADMIN',
    },
  ];
}

export async function switchActiveCluster(clusterId: string): Promise<{ ok: true; clusterId: string }> {
  const cookieStore = await cookies();
  const sessionToken =
    cookieStore.get('qoreliving_session')?.value ||
    cookieStore.get('qore_session')?.value;

  if (sessionToken) {
    try {
      const { payload } = await jwtVerify(sessionToken, getSessionSecretForAuth());
      const userId = typeof payload.sub === 'string' ? payload.sub : undefined;

      if (userId) {
        // Consultar clúster destino y desarrollo
        const [targetCluster] = await db
          .select({
            cluster: clusters,
            development: developments,
          })
          .from(clusters)
          .leftJoin(developments, eq(developments.id, clusters.developmentId))
          .where(eq(clusters.id, clusterId))
          .limit(1);

        // Consultar membresía para el rol en el clúster destino
        const [membership] = await db
          .select()
          .from(clusterMemberships)
          .where(and(eq(clusterMemberships.userId, userId), eq(clusterMemberships.clusterId, clusterId)))
          .limit(1);

        // Consultar assignment para unit_id o rol fallback
        const [assignment] = await db
          .select()
          .from(userAssignments)
          .where(and(eq(userAssignments.userId, userId), eq(userAssignments.clusterId, clusterId)))
          .limit(1);

        const isSuperUser = payload.role === 'SUPERUSER';
        const isTenantAdmin = payload.role === 'TENANT_ADMIN';
        const role = isSuperUser
          ? 'SUPERUSER'
          : isTenantAdmin
          ? 'TENANT_ADMIN'
          : (membership?.role as SessionRole) || (assignment?.role as SessionRole) || (payload.role as SessionRole) || 'LOCAL_ADMIN';

        const tenantId =
          targetCluster?.development?.tenantId ||
          assignment?.tenantId ||
          (typeof payload.tenant_id === 'string' ? payload.tenant_id : '10000000-0000-4000-8000-000000000001');

        let parsedFlags = fallbackFlags;
        if (targetCluster?.cluster?.featureFlags) {
          const flagsCheck = featureFlagsSchema.safeParse(targetCluster.cluster.featureFlags);
          if (flagsCheck.success) {
            parsedFlags = flagsCheck.data;
          }
        }

        const newToken = await new SignJWT({
          tenant_id: tenantId,
          cluster_id: clusterId,
          unit_id: assignment?.unitId ?? (payload.unit_id as string | undefined),
          role,
          email: payload.email,
          display_name: payload.display_name,
          feature_flags: parsedFlags,
          must_change_password: Boolean(payload.must_change_password),
        })
          .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
          .setSubject(userId)
          .setIssuedAt()
          .setExpirationTime('8h')
          .sign(getSessionSecretForAuth());

        const sessionCookieOptions = {
          httpOnly: true,
          sameSite: 'lax' as const,
          secure: process.env.NODE_ENV === 'production',
          path: '/',
          maxAge: 60 * 60 * 8, // 8 horas
        };

        cookieStore.set('qoreliving_session', newToken, sessionCookieOptions);
        cookieStore.set('qore_session', newToken, sessionCookieOptions);
      }
    } catch (jwtErr) {
      console.warn('Advertencia al reemitir JWT en switchActiveCluster:', jwtErr);
    }
  }

  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 días
  };

  cookieStore.set(ACTIVE_CLUSTER_COOKIE, clusterId, cookieOptions);
  cookieStore.set(LEGACY_ACTIVE_CLUSTER_COOKIE, clusterId, cookieOptions);
  revalidatePath('/', 'layout');
  return { ok: true, clusterId };
}

export async function getCurrentClusterContext(
  route: 'admin' | 'resident' | 'protected' | 'primer-ingreso' = 'protected'
): Promise<ClusterContext> {
  const cookieStore = await cookies();
  const sessionToken =
    cookieStore.get('qoreliving_session')?.value ||
    cookieStore.get('qore_session')?.value;
  const activeClusterId =
    cookieStore.get(ACTIVE_CLUSTER_COOKIE)?.value ||
    cookieStore.get(LEGACY_ACTIVE_CLUSTER_COOKIE)?.value;

  if (!sessionToken) {
    if (route === 'admin' && isDevFallbackAllowed()) {
      const selectedId = activeClusterId || fallbackAdminContext.clusterId;
      const selectedCluster =
        fallbackAdminContext.assignedClusters.find((c) => c.id === selectedId) ||
        fallbackAdminContext.assignedClusters[0];
      const effectiveContext: ClusterContext = {
        ...fallbackAdminContext,
        clusterId: selectedCluster.id,
      };
      return getLiveFeatureFlagContext(effectiveContext);
    }
    redirect('/login');
  }

  const context = await getClusterContext(new NextRequest('http://localhost', { headers: { authorization: `Bearer ${sessionToken}` } }));
  if (context.mustChangePassword && (route as string) !== 'primer-ingreso') {
    redirect('/primer-ingreso');
  }

  // Buscar clúster activo en los clústeres asignados o autorizados
  let selectedCluster = context.assignedClusters.find((cluster) => cluster.id === activeClusterId);

  // Si activeClusterId está en cookie pero no se encontró en assignedClusters, verificar en DB
  if (!selectedCluster && activeClusterId && context.userId) {
    try {
      const [membership] = await db
        .select({
          cluster: clusters,
          developmentName: developments.name,
          membership: clusterMemberships,
        })
        .from(clusterMemberships)
        .innerJoin(clusters, eq(clusters.id, clusterMemberships.clusterId))
        .leftJoin(developments, eq(developments.id, clusters.developmentId))
        .where(
          and(
            eq(clusterMemberships.userId, context.userId),
            eq(clusterMemberships.clusterId, activeClusterId)
          )
        )
        .limit(1);

      if (membership) {
        selectedCluster = {
          id: membership.cluster.id,
          name: membership.cluster.name,
          developmentName: membership.developmentName || 'Desarrollo',
          tenantId: context.tenantId,
          role: (membership.membership.role as SessionRole) || context.role,
        };
        context.assignedClusters.push(selectedCluster);
      }
    } catch (err) {
      console.warn('Advertencia al consultar membresía para activeClusterId:', err);
    }
  }

  // Si no existe la cookie o no es válida para este usuario, seleccionar el primer clúster y setear cookie
  if (!selectedCluster && context.assignedClusters.length > 0) {
    selectedCluster = context.assignedClusters[0];
    try {
      const cookieOptions = {
        httpOnly: true,
        sameSite: 'lax' as const,
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      };
      cookieStore.set(ACTIVE_CLUSTER_COOKIE, selectedCluster.id, cookieOptions);
      cookieStore.set(LEGACY_ACTIVE_CLUSTER_COOKIE, selectedCluster.id, cookieOptions);
    } catch {
      // Ignorar si se invoca durante la fase de renderizado estricto del server component
    }
  }

  const activeRole: SessionRole =
    context.role === 'SUPERUSER'
      ? 'SUPERUSER'
      : context.role === 'TENANT_ADMIN'
      ? 'TENANT_ADMIN'
      : (selectedCluster?.role as SessionRole) || context.role;

  const activeContext = selectedCluster
    ? {
        ...context,
        clusterId: selectedCluster.id,
        tenantId: selectedCluster.tenantId || context.tenantId,
        unitId: selectedCluster.unitId ?? context.unitId,
        role: activeRole,
      }
    : context;

  return getLiveFeatureFlagContext(activeContext);
}

async function getLiveFeatureFlagContext(context: ClusterContext): Promise<ClusterContext> {
  try {
    const [cluster] = await db
      .select({ featureFlags: clusters.featureFlags })
      .from(clusters)
      .where(eq(clusters.id, context.clusterId))
      .limit(1);
    return cluster ? { ...context, featureFlags: featureFlagsSchema.parse(cluster.featureFlags) } : context;
  } catch (err) {
    console.warn('Advertencia DB al consultar feature flags (usando flags del contexto):', err);
    return context;
  }
}

export function getSessionSecretForAuth(): Uint8Array {
  return new TextEncoder().encode(getSessionSecret());
}
