'use server';

import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { SignJWT } from 'jose';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/shared/db/client';
import { clusters, developments, userAssignments, users } from '@/shared/db/schema';
import { getSessionSecretForAuth, type SessionRole } from '@/shared/lib/cluster-context';

const demoDestinations: Partial<Record<SessionRole, string>> = { SUPERUSER: '/superuser', LOCAL_ADMIN: '/admin', TENANT_ADMIN: '/tenant', RESIDENT_OWNER: '/residente', SECURITY_GUARD: '/seguridad', CLUBHOUSE_STAFF: '/clubhouse' };
function assertDemoEnabled() { if (process.env.NODE_ENV !== 'development' || process.env.FALLBACK_DEV_AUTH !== 'true') throw new Error('El acceso demo solo está habilitado en desarrollo con FALLBACK_DEV_AUTH=true.'); }

async function issueSession(email: string, expectedRole?: SessionRole) {
  const records = await db.select({ user: users, assignment: userAssignments, cluster: clusters }).from(users).innerJoin(userAssignments, eq(userAssignments.userId, users.id)).leftJoin(clusters, eq(clusters.id, userAssignments.clusterId)).where(eq(users.email, email.toLowerCase())).limit(20);
  const record = records.find(({ assignment }) => !expectedRole || assignment.role === expectedRole) ?? records[0];
  if (!record || !record.user.isActive) throw new Error('La cuenta no está disponible.');
  let cluster = record.cluster;
  if (!cluster && record.assignment.tenantId) {
    const [tenantCluster] = await db.select({ cluster: clusters }).from(clusters).innerJoin(developments, eq(developments.id, clusters.developmentId)).where(eq(developments.tenantId, record.assignment.tenantId)).limit(1);
    cluster = tenantCluster?.cluster;
  }
  if (!cluster) throw new Error('La cuenta no tiene un clúster configurado. Ejecuta el seed.');
  if (expectedRole && record.assignment.role !== expectedRole) throw new Error('La cuenta no tiene el rol esperado.');
  const token = await new SignJWT({ tenant_id: record.assignment.tenantId, cluster_id: cluster.id, unit_id: record.assignment.unitId ?? undefined, role: record.assignment.role, email: record.user.email, display_name: `${record.user.firstName} ${record.user.lastName}`, feature_flags: cluster.featureFlags }).setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setSubject(record.user.id).setIssuedAt().setExpirationTime('8h').sign(getSessionSecretForAuth());
  (await cookies()).set('qoreliving_session', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 8 });
  (await cookies()).set('qoreliving_active_cluster_id', cluster.id, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 8 });
  redirect(demoDestinations[record.assignment.role] ?? '/');
}

export async function loginAction(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash))) throw new Error('Correo o contraseña incorrectos.');
  await issueSession(email);
}

export async function demoLoginAction(formData: FormData) {
  assertDemoEnabled();
  const email = String(formData.get('demoEmail') ?? '').trim().toLowerCase();
  const expectedRole = String(formData.get('demoRole') ?? '') as SessionRole;
  await issueSession(email, expectedRole);
}

export async function logoutAction() { const cookieStore = await cookies(); cookieStore.delete('qoreliving_session'); cookieStore.delete('qoreliving_active_cluster_id'); redirect('/login'); }
