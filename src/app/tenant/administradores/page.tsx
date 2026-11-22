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
        <header className="liquid-glass-elevated rounded-[2.25rem] p-6 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 bg-blue-500/10 dark:bg-blue-500/20">
                Tenant & Multitenancy
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-3xl">
              Administración Multiclúster
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 md:text-sm">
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
