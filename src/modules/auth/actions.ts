'use server';

import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { SignJWT } from 'jose';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/shared/db/client';
import { clusters, developments, userAssignments, users } from '@/shared/db/schema';
import { getSessionSecretForAuth, type SessionRole } from '@/shared/lib/cluster-context';

const demoDestinations: Partial<Record<SessionRole, string>> = {
  SUPERUSER: '/superuser',
  LOCAL_ADMIN: '/admin',
  TENANT_ADMIN: '/tenant',
  RESIDENT_OWNER: '/residente',
  SECURITY_GUARD: '/seguridad',
  CLUBHOUSE_STAFF: '/clubhouse',
};

const fallbackDemoProfiles: Record<
  string,
  {
    id: string;
    role: SessionRole;
    tenantId: string;
    clusterId: string;
    unitId?: string;
    firstName: string;
    lastName: string;
  }
> = {
  'superadmin@qoreliving.com': {
    id: '10000000-0000-4000-8000-000000000027',
    role: 'SUPERUSER',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Platform',
    lastName: 'Owner',
  },
  'admin@senderos18.com': {
    id: '10000000-0000-4000-8000-000000000022',
    role: 'LOCAL_ADMIN',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Admin',
    lastName: 'Local',
  },
  'admin@sadasi.com': {
    id: '10000000-0000-4000-8000-000000000021',
    role: 'TENANT_ADMIN',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Tenant',
    lastName: 'Admin',
  },
  'residente1@senderos18.com': {
    id: '10000000-0000-4000-8000-000000000023',
    role: 'RESIDENT_OWNER',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    unitId: '10000000-0000-4000-8000-000000000011',
    firstName: 'Residente',
    lastName: 'Casa 01',
  },
  'residente2@senderos18.com': {
    id: '10000000-0000-4000-8000-000000000024',
    role: 'RESIDENT_OWNER',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    unitId: '10000000-0000-4000-8000-000000000012',
    firstName: 'Residente',
    lastName: 'Casa 02',
  },
  'guardia@senderos18.com': {
    id: '10000000-0000-4000-8000-000000000025',
    role: 'SECURITY_GUARD',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Guardia',
    lastName: 'Caseta',
  },
  'staff@senderos18.com': {
    id: '10000000-0000-4000-8000-000000000026',
    role: 'CLUBHOUSE_STAFF',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Staff',
    lastName: 'Casa Club',
  },
};

const defaultFlags = {
  has_amenities: true,
  amenities_booking_system: true,
  has_security_booth: true,
  has_parcel_management: true,
  has_developer_warranty: true,
  enforce_solvency_for_qr: true,
  enable_voting_module: false,
};

function assertDemoEnabled() {
  const isDev = process.env.NODE_ENV === 'development';
  const isStagingDemo = process.env.FALLBACK_DEV_AUTH === 'true';
  const isVercel = Boolean(process.env.VERCEL || process.env.NEXT_PUBLIC_VERCEL_ENV);
  if (!isDev && !isStagingDemo && !isVercel) {
    throw new Error('El acceso demo no está habilitado en este entorno.');
  }
}

async function issueSession(email: string, expectedRole?: SessionRole) {
  let records: Array<{
    user: typeof users.$inferSelect;
    assignment: typeof userAssignments.$inferSelect;
    cluster: typeof clusters.$inferSelect | null;
  }> = [];

  const allowFallback =
    process.env.FALLBACK_DEV_AUTH !== 'false' ||
    process.env.NODE_ENV === 'development' ||
    Boolean(process.env.VERCEL);

  try {
    records = await db
      .select({ user: users, assignment: userAssignments, cluster: clusters })
      .from(users)
      .innerJoin(userAssignments, eq(userAssignments.userId, users.id))
      .leftJoin(clusters, eq(clusters.id, userAssignments.clusterId))
      .where(eq(users.email, email.toLowerCase()))
      .limit(20);
  } catch (dbErr) {
    console.warn('Advertencia DB al consultar usuario (se intentará perfil demo si aplica):', dbErr);
    if (!allowFallback) throw dbErr;
  }

  const record =
    records.find(({ assignment }) => !expectedRole || assignment.role === expectedRole) ??
    records[0];

  // Si no se encuentra en DB o falló la conexión, usamos el perfil demo de respaldo si está habilitado
  if (!record && allowFallback && fallbackDemoProfiles[email.toLowerCase()]) {
    const demo = fallbackDemoProfiles[email.toLowerCase()];
    const token = await new SignJWT({
      tenant_id: demo.tenantId,
      cluster_id: demo.clusterId,
      unit_id: demo.unitId,
      role: demo.role,
      email: email.toLowerCase(),
      display_name: `${demo.firstName} ${demo.lastName}`,
      feature_flags: defaultFlags,
    })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(demo.id)
      .setIssuedAt()
      .setExpirationTime('8h')
      .sign(getSessionSecretForAuth());

    const cookieStore = await cookies();
    cookieStore.set('qoreliving_session', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 8,
    });
    cookieStore.set('qoreliving_active_cluster_id', demo.clusterId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 8,
    });

    redirect(demoDestinations[demo.role] ?? '/');
  }

  if (!record || !record.user.isActive) throw new Error('La cuenta no está disponible.');
  let cluster = record.cluster;
  if (!cluster && record.assignment.tenantId) {
    const [tenantCluster] = await db
      .select({ cluster: clusters })
      .from(clusters)
      .innerJoin(developments, eq(developments.id, clusters.developmentId))
      .where(eq(developments.tenantId, record.assignment.tenantId))
      .limit(1);
    cluster = tenantCluster?.cluster;
  }
  if (!cluster) throw new Error('La cuenta no tiene un clúster configurado. Ejecuta el seed.');
  if (expectedRole && record.assignment.role !== expectedRole)
    throw new Error('La cuenta no tiene el rol esperado.');

  const token = await new SignJWT({
    tenant_id: record.assignment.tenantId,
    cluster_id: cluster.id,
    unit_id: record.assignment.unitId ?? undefined,
    role: record.assignment.role,
    email: record.user.email,
    display_name: `${record.user.firstName} ${record.user.lastName}`,
    feature_flags: cluster.featureFlags,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(record.user.id)
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(getSessionSecretForAuth());

  const cookieStore = await cookies();
  cookieStore.set('qoreliving_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 8,
  });
  cookieStore.set('qoreliving_active_cluster_id', cluster.id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 8,
  });

  redirect(demoDestinations[record.assignment.role] ?? '/');
}

export async function loginAction(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash)))
    throw new Error('Correo o contraseña incorrectos.');
  await issueSession(email);
}

export async function demoLoginAction(formData: FormData) {
  assertDemoEnabled();
  const email = String(formData.get('demoEmail') ?? '').trim().toLowerCase();
  const expectedRole = String(formData.get('demoRole') ?? '') as SessionRole;
  await issueSession(email, expectedRole);
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete('qoreliving_session');
  cookieStore.delete('qoreliving_active_cluster_id');
  redirect('/login');
}
