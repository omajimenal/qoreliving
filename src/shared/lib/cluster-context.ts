import { jwtVerify, SignJWT } from 'jose';
import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { and, eq, isNotNull } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { clusters, developments, userAssignments, clusterMemberships, users, tenants } from '@/shared/db/schema';
import { featureFlagsSchema, type FeatureFlags } from '@/shared/types/core';

export type SessionRole = 'SUPERUSER' | 'TENANT_ADMIN' | 'LOCAL_ADMIN' | 'RESIDENT_OWNER' | 'RESIDENT_TENANT' | 'CLUBHOUSE_STAFF' | 'SECURITY_GUARD';
export type AssignedCluster = { id: string; name: string; developmentName: string; tenantId: string; unitId?: string; role: SessionRole };
export type ClusterContext = {
  userId: string;
  tenantId: string;
  clusterId: string;
  clusterName?: string;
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
  if (process.env.FALLBACK_DEV_AUTH === 'false') return false;
  return process.env.FALLBACK_DEV_AUTH === 'true';
}

export function isInMemoryFallbackAllowed(): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  return process.env.ENABLE_IN_MEMORY_FALLBACK === 'true';
}

const developmentSecret = 'qoreliving-development-only-secret-change-me';
function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV !== 'production') {
    return developmentSecret;
  }
  throw new Error('FATAL: SESSION_SECRET environment variable is required in production.');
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
  // Verificación en base de datos: rechazar sesión si el usuario fue desactivado
  try {
    const [dbUser] = await db
      .select({ isActive: users.isActive })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (dbUser && dbUser.isActive === false) {
      throw new Error('Esta cuenta ha sido desactivada por la administración.');
    }
    // Verificación de suspensión del Tenant para usuarios no-SUPERUSER
    if (role !== 'SUPERUSER' && tenantId) {
      const [dbTenant] = await db
        .select({ isActive: tenants.isActive })
        .from(tenants)
        .where(eq(tenants.id, tenantId))
        .limit(1);
      if (dbTenant && dbTenant.isActive === false) {
        throw new Error('La empresa u organización asociada a esta cuenta se encuentra suspendida temporalmente.');
      }
    }
  } catch (dbErr) {
    if (dbErr instanceof Error && (dbErr.message.includes('desactivada') || dbErr.message.includes('suspendida'))) {
      throw dbErr;
    }
  }

  const assignedClusters = await getUserAssignedClusters(userId, clusterId, tenantId, role);
  return { userId, tenantId, clusterId, unitId, role, displayName, email, featureFlags: parsedFlags.data, assignedClusters, mustChangePassword };
}

export const ACTIVE_CLUSTER_COOKIE = 'qore_active_cluster_id';
export const LEGACY_ACTIVE_CLUSTER_COOKIE = 'qoreliving_active_cluster_id';
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 días (2,592,000 segundos)
export const SESSION_JWT_EXPIRATION = '30d';

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
    expires: new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000),
  };
}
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
    // Si el usuario es SUPERUSER, opera a nivel macro (Plataforma Global) sin privadas asignadas
    if (fallbackRole === 'SUPERUSER') {
      return [];
    }

    // Si el usuario es TENANT_ADMIN, tiene visibilidad y conmutación a los clústeres de su organización
    if (fallbackRole === 'TENANT_ADMIN' && fallbackTenantId) {
      const tenantClusters = await db
        .select({ cluster: clusters, developmentName: developments.name })
        .from(clusters)
        .innerJoin(developments, eq(developments.id, clusters.developmentId))
        .where(eq(developments.tenantId, fallbackTenantId))
        .orderBy(clusters.name);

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

    // 1. Consultar tabla puente cluster_memberships para usuarios con asignación local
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

    // Si no tiene registros en DB, intentar consultar su clúster asignado específico
    if (fallbackClusterId) {
      const [singleCluster] = await db
        .select({ cluster: clusters, developmentName: developments.name })
        .from(clusters)
        .leftJoin(developments, eq(developments.id, clusters.developmentId))
        .where(eq(clusters.id, fallbackClusterId))
        .limit(1);

      if (singleCluster) {
        return [
          {
            id: singleCluster.cluster.id,
            name: singleCluster.cluster.name,
            developmentName: singleCluster.developmentName || 'Desarrollo Residencial',
            tenantId: fallbackTenantId ?? '10000000-0000-4000-8000-000000000001',
            role: fallbackRole ?? 'LOCAL_ADMIN',
          },
        ];
      }
    }
  } catch (err) {
    console.warn('Advertencia DB al obtener clusters asignados:', err);
  }

  // Fallback defensivo para que la sesión de usuario nunca quede huérfana de clúster.
  // Para administradores (LOCAL_ADMIN o TENANT_ADMIN), retornar el catálogo de clústeres asignados
  if (fallbackRole === 'LOCAL_ADMIN' || fallbackRole === 'TENANT_ADMIN' || isDevFallbackAllowed()) {
    return fallbackAdminContext.assignedClusters;
  }

  const defaultFallbackId = fallbackClusterId || '10000000-0000-4000-8000-000000000003';
  return [
    {
      id: defaultFallbackId,
      name: 'Senderos Mz 18 Lt 1',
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
        let tenantId = (payload.tenant_id as string) || fallbackAdminContext.tenantId;
        let unitId = payload.unit_id as string | undefined;
        let parsedFlags = fallbackFlags;

        try {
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

          if (targetCluster) {
            if (payload.role === 'SUPERUSER' && targetCluster.development?.tenantId) {
              tenantId = targetCluster.development.tenantId;
            }
            if (targetCluster.cluster?.featureFlags) {
              const flagsCheck = featureFlagsSchema.safeParse(targetCluster.cluster.featureFlags);
              if (flagsCheck.success) {
                parsedFlags = flagsCheck.data;
              }
            }
          }

          // Consultar assignment para unit_id si existe
          const [assignment] = await db
            .select()
            .from(userAssignments)
            .where(and(eq(userAssignments.userId, userId), eq(userAssignments.clusterId, clusterId)))
            .limit(1);

          if (assignment?.unitId) {
            unitId = assignment.unitId;
          }
        } catch (dbErr) {
          console.warn('Advertencia DB al consultar targetCluster en switchActiveCluster (usando fallback):', dbErr);
        }

        const role = payload.role as SessionRole;

        const newToken = await new SignJWT({
          tenant_id: tenantId,
          cluster_id: clusterId,
          unit_id: unitId,
          role, // ROL ESTRICTAMENTE INMUTABLE
          email: payload.email,
          display_name: payload.display_name,
          feature_flags: parsedFlags,
          must_change_password: Boolean(payload.must_change_password),
        })
          .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
          .setSubject(userId)
          .setIssuedAt()
          .setExpirationTime(SESSION_JWT_EXPIRATION)
          .sign(getSessionSecretForAuth());

        const sessionCookieOptions = getSessionCookieOptions();

        cookieStore.set('qoreliving_session', newToken, sessionCookieOptions);
        cookieStore.set('qore_session', newToken, sessionCookieOptions);
      }
    } catch (jwtErr) {
      console.warn('Advertencia al reemitir JWT en switchActiveCluster:', jwtErr);
    }
  }

  const cookieOptions = getSessionCookieOptions();

  cookieStore.set(ACTIVE_CLUSTER_COOKIE, clusterId, cookieOptions);
  cookieStore.set(LEGACY_ACTIVE_CLUSTER_COOKIE, clusterId, cookieOptions);
  revalidatePath('/', 'layout');
  revalidatePath('/admin', 'layout');
  revalidatePath('/residente', 'layout');
  return { ok: true, clusterId };
}

export async function getCurrentClusterContext(
  route: 'admin' | 'resident' | 'protected' | 'primer-ingreso' | 'change-password' = 'protected'
): Promise<ClusterContext> {
  const cookieStore = await cookies();
  const sessionToken =
    cookieStore.get('qoreliving_session')?.value ||
    cookieStore.get('qore_session')?.value;
  const activeClusterId =
    cookieStore.get(ACTIVE_CLUSTER_COOKIE)?.value ||
    cookieStore.get(LEGACY_ACTIVE_CLUSTER_COOKIE)?.value;

  if (!sessionToken) {
    if ((route === 'admin' || route === 'protected') && isDevFallbackAllowed()) {
      const selectedId = activeClusterId || fallbackAdminContext.clusterId;
      const selectedCluster =
        fallbackAdminContext.assignedClusters.find((c) => c.id === selectedId) ||
        fallbackAdminContext.assignedClusters[0];
      const effectiveContext: ClusterContext = {
        ...fallbackAdminContext,
        clusterId: selectedCluster.id,
        clusterName: selectedCluster.name,
      };
      return getLiveFeatureFlagContext(effectiveContext);
    }
    redirect('/login');
  }

  let context: ClusterContext;
  try {
    context = await getClusterContext(new NextRequest('http://localhost', { headers: { authorization: `Bearer ${sessionToken}` } }));
  } catch (sessionErr) {
    if (sessionErr instanceof Error && sessionErr.message.includes('desactivada')) {
      redirect('/login?error=' + encodeURIComponent('Tu cuenta ha sido desactivada por la administración.'));
    }
    redirect('/login');
  }

  if (context.mustChangePassword && !['primer-ingreso', 'change-password'].includes(route as string)) {
    redirect('/auth/change-password');
  }

  // SUPERUSER (Platform Owner):
  // Opera a nivel macro (Tenants SaaS, Desarrollos y Configuración Global).
  // No pertenece a ningún clúster condominal ni depende forzosamente de cookies active_cluster_id.
  if (context.role === 'SUPERUSER') {
    const superuserContext: ClusterContext = {
      ...context,
      clusterId: context.clusterId || '00000000-0000-0000-0000-000000000000',
      clusterName: 'Infraestructura Global',
      role: 'SUPERUSER',
    };
    return getLiveFeatureFlagContext(superuserContext);
  }

  // PERMISOS DEL SELECTOR DE CLÚSTERES:
  // - TENANT_ADMIN y LOCAL_ADMIN: Pueden conmutar activamente entre sus clústeres asignados o autorizados.
  // - SECURITY_GUARD, CLUBHOUSE_STAFF, RESIDENT_OWNER: Contexto FIJO y RESTRINGIDO a su asignación oficial.
  const canSwitchContext =
    context.role === 'TENANT_ADMIN' ||
    context.role === 'LOCAL_ADMIN';

  let selectedCluster: AssignedCluster | undefined;

  if (canSwitchContext && activeClusterId) {
    // Buscar en la lista autorizada de clústeres asignados
    selectedCluster = context.assignedClusters.find((cluster) => cluster.id === activeClusterId);
  }

  // Si no se encontró por activeClusterId de cookie, buscar por el clusterId del token si coincide
  if (!selectedCluster && context.clusterId) {
    selectedCluster = context.assignedClusters.find((cluster) => cluster.id === context.clusterId);
  }

  // Si no se encontró un clúster válido, fijar al primer clúster asignado legítimo
  if (!selectedCluster && context.assignedClusters.length > 0) {
    selectedCluster = context.assignedClusters[0];
  }

  if (canSwitchContext && selectedCluster) {
    try {
      const cookieOptions = getSessionCookieOptions();
      cookieStore.set(ACTIVE_CLUSTER_COOKIE, selectedCluster.id, cookieOptions);
      cookieStore.set(LEGACY_ACTIVE_CLUSTER_COOKIE, selectedCluster.id, cookieOptions);
    } catch {
      // Ignorar si se invoca durante la fase de renderizado estricto del server component
    }
  }

  const targetClusterId = selectedCluster?.id || context.clusterId;
  const targetClusterName = selectedCluster?.name || context.clusterName;

  // PRINCIPIO DE SEGURIDAD 1: INMUTABILIDAD DEL ROL
  // role es ESTRICTAMENTE context.role (conserva siempre SUPERUSER, TENANT_ADMIN o LOCAL_ADMIN)
  const activeContext: ClusterContext = {
    ...context,
    clusterId: targetClusterId,
    clusterName: targetClusterName,
    tenantId: selectedCluster?.tenantId || context.tenantId,
    unitId: selectedCluster?.unitId ?? context.unitId,
    role: context.role, // ESTRICTAMENTE INMUTABLE
  };

  return getLiveFeatureFlagContext(activeContext);
}

async function getLiveFeatureFlagContext(context: ClusterContext): Promise<ClusterContext> {
  try {
    const [cluster] = await db
      .select({ featureFlags: clusters.featureFlags, name: clusters.name })
      .from(clusters)
      .where(eq(clusters.id, context.clusterId))
      .limit(1);
    if (cluster) {
      return {
        ...context,
        clusterName: context.clusterName || cluster.name,
        featureFlags: featureFlagsSchema.parse(cluster.featureFlags),
      };
    }
    return context;
  } catch (err) {
    console.warn('Advertencia DB al consultar feature flags (usando flags del contexto):', err);
    return context;
  }
}

export function getSessionSecretForAuth(): Uint8Array {
  return new TextEncoder().encode(getSessionSecret());
}
