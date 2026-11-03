import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { jwtVerify } from 'jose';
import { getSessionSecretForAuth } from '@/shared/lib/cluster-context';

export const dynamic = 'force-dynamic';

const roleRoutes: Record<string, string> = {
  SUPERUSER: '/superuser',
  LOCAL_ADMIN: '/admin',
  TENANT_ADMIN: '/tenant',
  RESIDENT_OWNER: '/residente',
  RESIDENT_TENANT: '/residente',
  SECURITY_GUARD: '/seguridad',
  CLUBHOUSE_STAFF: '/clubhouse',
};

export default async function HomePage() {
  const cookieStore = await cookies();
  const token =
    cookieStore.get('qoreliving_session')?.value ||
    cookieStore.get('qore_session')?.value;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, getSessionSecretForAuth());
      if (payload.must_change_password) {
        redirect('/auth/change-password');
      }
      const role = typeof payload.role === 'string' ? payload.role : 'RESIDENT_OWNER';
      redirect(roleRoutes[role] || '/residente');
    } catch {
      // Si el token expiró o es inválido, continuar a /login
    }
  }

  redirect('/login');
}
