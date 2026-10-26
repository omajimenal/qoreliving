import { redirect } from 'next/navigation';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const context = await getCurrentClusterContext('protected');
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
