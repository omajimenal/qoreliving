import { redirect } from 'next/navigation';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AppShell } from '@/shared/components/AppShell';
import { getAdministratorsAndClustersData } from '@/modules/tenancy/admin-actions';
import { AdminMembershipsClient } from './admin-memberships-client';

export const dynamic = 'force-dynamic';

export default async function TenantAdministradoresPage() {
  const context = await getCurrentClusterContext('protected');
  if (!['TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) {
    redirect('/login?error=forbidden');
  }

  const { administrators, clusters } = await getAdministratorsAndClustersData();

  return (
    <AppShell context={context}>
      <section className="mx-auto max-w-6xl space-y-6 pb-12">
        <header className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">
              QoreLiving · Tenant & Multitenancy
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl">
              Administración Multiclúster
            </h1>
            <p className="mt-1 text-xs text-slate-500 md:text-sm">
              Asigna una o múltiples privadas/manzanas a los administradores locales para que puedan alternar de privada sin cerrar sesión.
            </p>
          </div>
        </header>

        <AdminMembershipsClient
          initialAdministrators={administrators}
          availableClusters={clusters}
          currentUserRole={context.role}
          currentUserClusterId={context.clusterId}
        />
      </section>
    </AppShell>
  );
}
