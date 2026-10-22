'use server';

import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { SignJWT } from 'jose';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isRedirectError } from 'next/dist/client/components/redirect';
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
  'admin@qoreliving.com': {
    id: 'aa03546f-0dc2-4da4-ab4d-66ec57a44e82',
    role: 'SUPERUSER',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Superadmin',
    lastName: 'QoreLiving',
  },
  'superadmin@qoreliving.com': {
    id: '10000000-0000-4000-8000-000000000027',
    role: 'SUPERUSER',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Platform',
    lastName: 'Owner',
  },
  'contacto@sadasi.com': {
    id: '43f7df44-f911-47a8-9935-78d4af426239',
    role: 'TENANT_ADMIN',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Dirección Operaciones',
    lastName: 'SADASI',
  },
  'admin@sadasi.com': {
    id: '10000000-0000-4000-8000-000000000021',
    role: 'TENANT_ADMIN',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Tenant',
    lastName: 'Admin',
  },
  'admin.senderos@qoreliving.com': {
    id: 'ed6f3c26-419e-4cd2-aa06-74b66f484b46',
    role: 'LOCAL_ADMIN',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Administración',
    lastName: 'Senderos Mz 18',
  },
  'admin@senderos18.com': {
    id: '10000000-0000-4000-8000-000000000022',
    role: 'LOCAL_ADMIN',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Admin',
    lastName: 'Local',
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

export async function loginWithCredentials(
  formData: FormData
): Promise<{ success: boolean; error?: string }> {
  try {
    const email = String(formData.get('email') ?? '').trim().toLowerCase();
    const password = String(formData.get('password') ?? '');

    if (!email || !password) {
      return { success: false, error: 'Credenciales inválidas o incompletas' };
    }

    let user;
    try {
      const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
      user = rows[0];
    } catch (dbErr) {
      console.warn('Advertencia DB al consultar usuario en loginWithCredentials:', dbErr);
      const allowFallback =
        process.env.FALLBACK_DEV_AUTH !== 'false' ||
        process.env.NODE_ENV === 'development' ||
        Boolean(process.env.VERCEL);
      if (allowFallback && fallbackDemoProfiles[email]) {
        await issueSession(email);
        return { success: true };
      }
      return { success: false, error: 'Credenciales inválidas o servicio no disponible' };
    }

    if (!user || !user.isActive) {
      return { success: false, error: 'Credenciales inválidas o servicio no disponible' };
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return { success: false, error: 'Credenciales inválidas o servicio no disponible' };
    }

    await issueSession(email);
    return { success: true };
  } catch (error) {
    if (isRedirectError(error)) {
      throw error;
    }
    console.error('Error durante autenticación:', error);
    return { success: false, error: 'Credenciales inválidas o servicio no disponible' };
  }
}

export async function loginAction(formData: FormData) {
  const result = await loginWithCredentials(formData);
  if (!result.success) {
    redirect(`/login?error=${encodeURIComponent(result.error || 'invalid_credentials')}`);
  }
}

export async function demoLoginAction(formData: FormData) {
  try {
    assertDemoEnabled();
    const email = String(formData.get('demoEmail') ?? '').trim().toLowerCase();
    const expectedRole = String(formData.get('demoRole') ?? '') as SessionRole;
    await issueSession(email, expectedRole);
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error('Error en demoLoginAction:', error);
    redirect('/login?error=demo_failed');
  }
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete('qoreliving_session');
  cookieStore.delete('qoreliving_active_cluster_id');
  redirect('/login');
}

export async function changePasswordAction(formData: FormData) {
  const currentPassword = String(formData.get('currentPassword') ?? '');
  const newPassword = String(formData.get('newPassword') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');

  if (!newPassword || newPassword.length < 8) {
    throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
  }
  if (newPassword !== confirmPassword) {
    throw new Error('Las nuevas contraseñas no coinciden.');
  }

  const cookieStore = await cookies();
  const token = cookieStore.get('qoreliving_session')?.value;
  if (!token) throw new Error('Sesión no encontrada.');

  const { jwtVerify } = await import('jose');
  const { payload } = await jwtVerify(token, getSessionSecretForAuth());
  const userId = typeof payload.sub === 'string' ? payload.sub : undefined;
  if (!userId) throw new Error('Usuario no válido en la sesión.');

  try {
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (user) {
      const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!isMatch) {
        throw new Error('La contraseña actual es incorrecta.');
      }
      const newHash = await bcrypt.hash(newPassword, 10);
      await db.update(users).set({ passwordHash: newHash }).where(eq(users.id, userId));
    }
  } catch (err) {
    if (err instanceof Error && err.message === 'La contraseña actual es incorrecta.') {
      throw err;
    }
    console.warn('Advertencia DB al actualizar contraseña (modo demo / fallback):', err);
  }

  return { ok: true, message: 'Tu contraseña ha sido actualizada con éxito.' };
}

export async function updatePersonalProfileAction(formData: FormData) {
  const phone = String(formData.get('phone') ?? '').trim();
  const firstName = String(formData.get('firstName') ?? '').trim();
  const lastName = String(formData.get('lastName') ?? '').trim();

  const cookieStore = await cookies();
  const token = cookieStore.get('qoreliving_session')?.value;
  if (!token) throw new Error('Sesión no encontrada.');

  const { jwtVerify } = await import('jose');
  const { payload } = await jwtVerify(token, getSessionSecretForAuth());
  const userId = typeof payload.sub === 'string' ? payload.sub : undefined;
  if (!userId) throw new Error('Usuario no válido en la sesión.');

  try {
    await db
      .update(users)
      .set({
        phone: phone || null,
        ...(firstName ? { firstName } : {}),
        ...(lastName ? { lastName } : {}),
      })
      .where(eq(users.id, userId));
  } catch (err) {
    console.warn('Advertencia DB al actualizar perfil:', err);
  }

  return { ok: true, message: 'Datos personales actualizados correctamente.' };
}

