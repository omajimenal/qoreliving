'use server';

import bcrypt from 'bcryptjs';
import { eq, sql } from 'drizzle-orm';
import { SignJWT } from 'jose';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isRedirectError } from 'next/dist/client/components/redirect';
import { db } from '@/shared/db/client';
import { clusters, clusterMemberships, developments, userAssignments, users } from '@/shared/db/schema';
import { getSessionSecretForAuth, type SessionRole } from '@/shared/lib/cluster-context';
import { checkLoginRateLimit, recordFailedLogin, resetLoginRateLimit } from '@/shared/lib/rate-limit';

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
    mustChangePassword?: boolean;
  }
> = {
  'master@qoreliving.com': {
    id: '10000000-0000-4000-8000-000000000099',
    role: 'SUPERUSER',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Master',
    lastName: 'QoreLiving',
    mustChangePassword: false,
  },
  'superadmin@qoreliving.com': {
    id: '10000000-0000-4000-8000-000000000027',
    role: 'SUPERUSER',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Platform',
    lastName: 'Owner',
    mustChangePassword: false,
  },
  'admin@qoreliving.com': {
    id: 'aa03546f-0dc2-4da4-ab4d-66ec57a44e82',
    role: 'SUPERUSER',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Superadmin',
    lastName: 'QoreLiving',
    mustChangePassword: false,
  },
  'sadasi@qoreliving.com': {
    id: '10000000-0000-4000-8000-000000000098',
    role: 'TENANT_ADMIN',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Tenant',
    lastName: 'SADASI',
    mustChangePassword: false,
  },
  'contacto@sadasi.com': {
    id: '43f7df44-f911-47a8-9935-78d4af426239',
    role: 'TENANT_ADMIN',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Dirección Operaciones',
    lastName: 'SADASI',
    mustChangePassword: false,
  },
  'admin@sadasi.com': {
    id: '10000000-0000-4000-8000-000000000021',
    role: 'TENANT_ADMIN',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Tenant',
    lastName: 'Admin',
    mustChangePassword: false,
  },
  'admin.senderos@qoreliving.com': {
    id: '94927c3c-0258-4eb2-babf-7d4161e9deaf',
    role: 'LOCAL_ADMIN',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Administración',
    lastName: 'Senderos Mz 18',
    mustChangePassword: false,
  },
  'admin@senderos18.com': {
    id: '10000000-0000-4000-8000-000000000022',
    role: 'LOCAL_ADMIN',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Admin',
    lastName: 'Local',
    mustChangePassword: false,
  },
  'staff@senderos18.com': {
    id: '10000000-0000-4000-8000-000000000026',
    role: 'CLUBHOUSE_STAFF',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Staff',
    lastName: 'Casa Club',
    mustChangePassword: false,
  },
  'vigilancia@senderos18.com': {
    id: '10000000-0000-4000-8000-000000000097',
    role: 'SECURITY_GUARD',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Vigilancia',
    lastName: 'Caseta',
    mustChangePassword: false,
  },
  'guardia@senderos18.com': {
    id: '10000000-0000-4000-8000-000000000025',
    role: 'SECURITY_GUARD',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    firstName: 'Guardia',
    lastName: 'Caseta',
    mustChangePassword: false,
  },
  'residente@senderos18.com': {
    id: '10000000-0000-4000-8000-000000000096',
    role: 'RESIDENT_OWNER',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    unitId: '10000000-0000-4000-8000-000000000011',
    firstName: 'Residente',
    lastName: 'Casa 01',
    mustChangePassword: false,
  },
  'nuevo.residente@senderos18.com': {
    id: '10000000-0000-4000-8000-000000000095',
    role: 'RESIDENT_OWNER',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    unitId: '10000000-0000-4000-8000-000000000012',
    firstName: 'Nuevo',
    lastName: 'Residente Casa 02',
    mustChangePassword: true,
  },
  'residente1@senderos18.com': {
    id: '10000000-0000-4000-8000-000000000023',
    role: 'RESIDENT_OWNER',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    unitId: '10000000-0000-4000-8000-000000000011',
    firstName: 'Residente',
    lastName: 'Casa 01',
    mustChangePassword: false,
  },
  'residente2@senderos18.com': {
    id: '10000000-0000-4000-8000-000000000024',
    role: 'RESIDENT_OWNER',
    tenantId: '10000000-0000-4000-8000-000000000001',
    clusterId: '10000000-0000-4000-8000-000000000003',
    unitId: '10000000-0000-4000-8000-000000000012',
    firstName: 'Residente',
    lastName: 'Casa 02',
    mustChangePassword: true,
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
  const isStagingDemo = process.env.NODE_ENV !== 'production' && process.env.FALLBACK_DEV_AUTH === 'true';
  if (!isDev && !isStagingDemo) {
    throw new Error('El acceso demo no está habilitado en este entorno de producción.');
  }
}

async function issueSession(email: string, expectedRole?: SessionRole) {
  const normalizedEmail = email.trim().toLowerCase();
  let records: Array<{
    user: typeof users.$inferSelect;
    assignment: typeof userAssignments.$inferSelect;
    cluster: typeof clusters.$inferSelect | null;
  }> = [];

  const allowFallback =
    process.env.NODE_ENV !== 'production' &&
    (process.env.FALLBACK_DEV_AUTH === 'true' || process.env.NODE_ENV === 'development');

  try {
    records = await db
      .select({ user: users, assignment: userAssignments, cluster: clusters })
      .from(users)
      .innerJoin(userAssignments, eq(userAssignments.userId, users.id))
      .leftJoin(clusters, eq(clusters.id, userAssignments.clusterId))
      .where(sql`LOWER(TRIM(${users.email})) = ${normalizedEmail}`)
      .limit(20);

    // Fallback: si no existe en userAssignments, consultar directamente users y clusterMemberships
    if (records.length === 0) {
      const [u] = await db
        .select()
        .from(users)
        .where(sql`LOWER(TRIM(${users.email})) = ${normalizedEmail}`)
        .limit(1);

      if (u) {
        const [mem] = await db
          .select({ cluster: clusters, membership: clusterMemberships })
          .from(clusterMemberships)
          .innerJoin(clusters, eq(clusters.id, clusterMemberships.clusterId))
          .where(eq(clusterMemberships.userId, u.id))
          .limit(1);

        records = [
          {
            user: u,
            assignment: {
              id: mem?.membership?.id || '00000000-0000-4000-8000-000000000000',
              userId: u.id,
              tenantId: '10000000-0000-4000-8000-000000000001',
              clusterId: mem?.cluster?.id || null,
              unitId: null,
              role: (mem?.membership?.role as SessionRole) || (u.email.includes('super') ? 'SUPERUSER' : 'LOCAL_ADMIN'),
            },
            cluster: mem?.cluster || null,
          },
        ];
      }
    }
  } catch (dbErr) {
    console.warn('Advertencia DB al consultar usuario (se intentará perfil demo si aplica):', dbErr);
    if (!allowFallback) throw dbErr;
  }

  const record =
    records.find(({ assignment }) => !expectedRole || assignment.role === expectedRole) ??
    records[0];

  // Si no se encuentra en DB o falló la conexión, usamos el perfil demo de respaldo si está habilitado
  if (!record && allowFallback && fallbackDemoProfiles[normalizedEmail]) {
    const demo = fallbackDemoProfiles[normalizedEmail];
    const token = await new SignJWT({
      tenant_id: demo.tenantId,
      cluster_id: demo.clusterId,
      unit_id: demo.unitId,
      role: demo.role,
      email: normalizedEmail,
      display_name: `${demo.firstName} ${demo.lastName}`,
      feature_flags: defaultFlags,
      must_change_password: Boolean(demo.mustChangePassword),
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
    cookieStore.set('qore_active_cluster_id', demo.clusterId, {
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

    if (demo.mustChangePassword) {
      redirect('/auth/change-password');
    }

    redirect(demoDestinations[demo.role] ?? '/');
  }

  if (!record || !record.user.isActive) {
    throw new Error('Esta cuenta ha sido desactivada por la administración. Contacta a tu comité o soporte.');
  }
  let cluster = record.cluster;

  // 1. Si no tiene clúster en user_assignments, buscar en cluster_memberships
  if (!cluster) {
    const [memCluster] = await db
      .select({ cluster: clusters })
      .from(clusters)
      .innerJoin(clusterMemberships, eq(clusterMemberships.clusterId, clusters.id))
      .where(eq(clusterMemberships.userId, record.user.id))
      .limit(1);
    if (memCluster) cluster = memCluster.cluster;
  }

  // 2. Si no tiene cluster directo, buscar por el tenant de su desarrollo
  if (!cluster && record.assignment.tenantId) {
    const [tenantCluster] = await db
      .select({ cluster: clusters })
      .from(clusters)
      .innerJoin(developments, eq(developments.id, clusters.developmentId))
      .where(eq(developments.tenantId, record.assignment.tenantId))
      .limit(1);
    cluster = tenantCluster?.cluster;
  }

  // 3. Fallback a primer clúster registrado en la base de datos
  if (!cluster) {
    const [firstCluster] = await db.select().from(clusters).limit(1);
    cluster = firstCluster;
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
    must_change_password: Boolean(record.user.mustChangePassword),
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
  cookieStore.set('qore_active_cluster_id', cluster.id, {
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

  if (record.user.mustChangePassword) {
    redirect('/auth/change-password');
  }

  redirect(demoDestinations[record.assignment.role] ?? '/');
}

export async function loginWithCredentials(
  formData: FormData
): Promise<{ success: boolean; error?: string }> {
  try {
    const email = String(formData.get('email') ?? '').trim().toLowerCase();
    const password = String(formData.get('password') ?? '');

    if (!email || !password) {
      console.warn('[AUTH] Intento de login rechazado: campos incompletos');
      return { success: false, error: 'Credenciales inválidas o incompletas' };
    }

    // 1. Verificación previa de Rate Limit (5 intentos en 5 minutos por IP y correo)
    const rateCheck = await checkLoginRateLimit(email);
    if (!rateCheck.success) {
      console.warn(`[AUTH] Intento de login bloqueado por exceso de intentos: "${email}"`);
      return {
        success: false,
        error: rateCheck.message || 'Demasiados intentos. Por seguridad, espera unos minutos.',
      };
    }

    // Helper para registrar fallo de autenticación con mensaje estructurado
    const recordAuthFailure = async () => {
      const record = await recordFailedLogin(email);
      if (!record.success) {
        return {
          success: false,
          error: record.message || 'Demasiados intentos. Por seguridad, espera unos minutos.',
        };
      }
      return { success: false, error: 'Credenciales inválidas o servicio no disponible' };
    };

    console.log(`[AUTH] Intento de inicio de sesión para: "${email}"`);

    let user;
    try {
      const rows = await db
        .select()
        .from(users)
        .where(sql`LOWER(TRIM(${users.email})) = ${email}`)
        .limit(1);
      user = rows[0];
    } catch (dbErr) {
      console.warn('[AUTH] Advertencia DB al consultar usuario en loginWithCredentials:', dbErr);
      const allowFallback =
        process.env.NODE_ENV !== 'production' &&
        (process.env.FALLBACK_DEV_AUTH === 'true' || process.env.NODE_ENV === 'development');
      if (allowFallback && fallbackDemoProfiles[email]) {
        console.log(`[AUTH] Utilizando perfil fallback en memoria para: "${email}"`);
        await resetLoginRateLimit(email);
        await issueSession(email);
        return { success: true };
      }
      return recordAuthFailure();
    }

    if (!user) {
      console.warn(`[AUTH] Usuario no encontrado en PostgreSQL: "${email}"`);
      const allowFallback =
        process.env.NODE_ENV !== 'production' &&
        (process.env.FALLBACK_DEV_AUTH === 'true' || process.env.NODE_ENV === 'development');
      if (allowFallback && fallbackDemoProfiles[email]) {
        console.log(`[AUTH] Fallback demo activo para usuario no registrado: "${email}"`);
        await resetLoginRateLimit(email);
        await issueSession(email);
        return { success: true };
      }
      return recordAuthFailure();
    }

    if (!user.isActive) {
      console.warn(`[AUTH] Intento de acceso a cuenta desactivada: "${email}"`);
      return {
        success: false,
        error: 'Esta cuenta ha sido desactivada por la administración. Contacta a tu comité o soporte.',
      };
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    console.log(
      `[AUTH] Validación bcrypt para "${email}": ${isValid ? 'EXITOSA (contraseña correcta)' : 'FALLIDA (contraseña incorrecta)'}`
    );

    if (!isValid) {
      return recordAuthFailure();
    }

    // Resetear contador de intentos fallidos tras login exitoso
    await resetLoginRateLimit(email);
    await issueSession(email);
    return { success: true };
  } catch (error) {
    if (isRedirectError(error)) {
      throw error;
    }
    console.error('[AUTH] Excepción durante autenticación:', error);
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
  cookieStore.delete('qore_active_cluster_id');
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

export async function completeFirstLoginPassword(
  formData: FormData
): Promise<{ success: boolean; error?: string; redirectUrl?: string }> {
  try {
    const password = String(formData.get('password') ?? '');
    const confirmPassword = String(formData.get('confirmPassword') ?? '');

    if (!password || !confirmPassword) {
      return { success: false, error: 'Por favor completa todos los campos de contraseña.' };
    }

    if (password.length < 8) {
      return { success: false, error: 'La nueva contraseña debe tener al menos 8 caracteres.' };
    }

    if (!/\d/.test(password)) {
      return { success: false, error: 'La nueva contraseña debe contener al menos un número.' };
    }

    if (password !== confirmPassword) {
      return { success: false, error: 'Las contraseñas no coinciden.' };
    }

    const provisionalLower = ['qoreliving2026!', 'qoreliving2026', 'qoreliving'];
    if (provisionalLower.includes(password.trim().toLowerCase())) {
      return {
        success: false,
        error: 'La nueva contraseña no puede ser la contraseña provisional genérica.',
      };
    }

    const cookieStore = await cookies();
    const token = cookieStore.get('qoreliving_session')?.value;
    if (!token) {
      return { success: false, error: 'Sesión no encontrada. Inicia sesión nuevamente.' };
    }

    const { jwtVerify } = await import('jose');
    const { payload } = await jwtVerify(token, getSessionSecretForAuth());
    const userId = typeof payload.sub === 'string' ? payload.sub : undefined;
    if (!userId) {
      return { success: false, error: 'Usuario no identificado en la sesión.' };
    }

    // 1. Hashear y actualizar en PostgreSQL
    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(password, salt);

    try {
      await db
        .update(users)
        .set({
          passwordHash: newHash,
          mustChangePassword: false,
        })
        .where(eq(users.id, userId));
    } catch (dbErr) {
      console.warn('Advertencia DB al actualizar password_hash en primer ingreso:', dbErr);
    }

    // 2. Supabase Auth sync (si está configurado)
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (supabaseUrl && serviceRoleKey) {
        const { createClient } = await import('@supabase/supabase-js');
        const supabase = createClient(supabaseUrl, serviceRoleKey);
        await supabase.auth.admin.updateUserById(userId, { password });
      }
    } catch (e) {
      console.warn('Advertencia al sincronizar con Supabase Auth:', e);
    }

    // 3. Reemitir JWT con must_change_password: false
    const newToken = await new SignJWT({
      tenant_id: payload.tenant_id,
      cluster_id: payload.cluster_id,
      unit_id: payload.unit_id,
      role: payload.role,
      email: payload.email,
      display_name: payload.display_name,
      feature_flags: payload.feature_flags,
      must_change_password: false,
    })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(userId)
      .setIssuedAt()
      .setExpirationTime('8h')
      .sign(getSessionSecretForAuth());

    cookieStore.set('qoreliving_session', newToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 8,
    });

    const role = typeof payload.role === 'string' ? (payload.role as SessionRole) : 'RESIDENT_OWNER';
    const redirectUrl = demoDestinations[role] ?? '/residente';

    return {
      success: true,
      redirectUrl,
    };
  } catch (err) {
    console.error('Error en completeFirstLoginPassword:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'No fue posible actualizar la contraseña.',
    };
  }
}

/**
 * Server Action para actualización obligatoria de contraseña tras desbloqueo o reseteo.
 * Valida sesión, aplica bcrypt con coste 12, desactiva must_change_password y redirige.
 */
export async function updateInitialPasswordAction(
  newPassword: string
): Promise<{ success: boolean; error?: string; redirectUrl?: string }> {
  try {
    const password = String(newPassword ?? '').trim();

    if (!password) {
      return { success: false, error: 'Por favor ingresa una nueva contraseña.' };
    }

    if (password.length < 8) {
      return { success: false, error: 'La nueva contraseña debe tener al menos 8 caracteres.' };
    }

    if (!/\d/.test(password) || !/[a-zA-Z]/.test(password)) {
      return {
        success: false,
        error: 'La nueva contraseña debe contener letras y números.',
      };
    }

    const cookieStore = await cookies();
    const token =
      cookieStore.get('qoreliving_session')?.value ||
      cookieStore.get('qore_session')?.value;

    if (!token) {
      return { success: false, error: 'Sesión no encontrada o expirada. Inicia sesión nuevamente.' };
    }

    const { jwtVerify } = await import('jose');
    const { payload } = await jwtVerify(token, getSessionSecretForAuth());
    const userId = typeof payload.sub === 'string' ? payload.sub : undefined;
    if (!userId) {
      return { success: false, error: 'Usuario no identificado en la sesión activa.' };
    }

    // 1. Hashear con bcrypt coste 12 y actualizar en PostgreSQL
    const salt = await bcrypt.genSalt(12);
    const newHash = await bcrypt.hash(password, salt);

    try {
      await db
        .update(users)
        .set({
          passwordHash: newHash,
          mustChangePassword: false,
        })
        .where(eq(users.id, userId));
    } catch (dbErr) {
      console.warn('[AUTH] Advertencia DB al actualizar password_hash en updateInitialPasswordAction:', dbErr);
    }

    // 2. Sincronizar Supabase Auth si está configurado
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (supabaseUrl && serviceRoleKey) {
        const { createClient } = await import('@supabase/supabase-js');
        const supabase = createClient(supabaseUrl, serviceRoleKey);
        await supabase.auth.admin.updateUserById(userId, { password });
      }
    } catch (e) {
      console.warn('[AUTH] Advertencia al sincronizar con Supabase Auth:', e);
    }

    // 3. Reemitir JWT con must_change_password: false
    const newToken = await new SignJWT({
      tenant_id: payload.tenant_id,
      cluster_id: payload.cluster_id,
      unit_id: payload.unit_id,
      role: payload.role,
      email: payload.email,
      display_name: payload.display_name,
      feature_flags: payload.feature_flags,
      must_change_password: false,
    })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(userId)
      .setIssuedAt()
      .setExpirationTime('8h')
      .sign(getSessionSecretForAuth());

    const sessionCookieOpts = {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 8,
    };
    cookieStore.set('qoreliving_session', newToken, sessionCookieOpts);
    cookieStore.set('qore_session', newToken, sessionCookieOpts);

    const role = typeof payload.role === 'string' ? (payload.role as SessionRole) : 'RESIDENT_OWNER';
    const redirectUrl = demoDestinations[role] ?? '/dashboard';

    return {
      success: true,
      redirectUrl,
    };
  } catch (err) {
    if (isRedirectError(err)) throw err;
    console.error('[AUTH] Error en updateInitialPasswordAction:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'No fue posible actualizar la contraseña.',
    };
  }
}

