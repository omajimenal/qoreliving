import { redirect } from 'next/navigation';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { FirstLoginClient } from './first-login-client';

export const dynamic = 'force-dynamic';

export default async function PrimerIngresoPage() {
  const context = await getCurrentClusterContext('primer-ingreso');

  // Si el usuario ya actualizó su contraseña, redirigir a su panel correspondiente
  if (!context.mustChangePassword) {
    const roleRoutes: Record<string, string> = {
      SUPERUSER: '/superuser',
      LOCAL_ADMIN: '/admin',
      TENANT_ADMIN: '/tenant',
      RESIDENT_OWNER: '/residente',
      RESIDENT_TENANT: '/residente',
      SECURITY_GUARD: '/seguridad',
      CLUBHOUSE_STAFF: '/clubhouse',
    };
    redirect(roleRoutes[context.role] || '/residente');
  }

  return (
    <FirstLoginClient
      userDisplayName={context.displayName}
      userEmail={context.email}
    />
  );
}
