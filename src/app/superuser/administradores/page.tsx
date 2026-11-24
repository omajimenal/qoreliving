import { redirect } from 'next/navigation';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { getAdministratorsAndClustersData } from '@/modules/tenancy/admin-actions';
import { AdminMembershipsClient } from '@/app/tenant/administradores/admin-memberships-client';

export const dynamic = 'force-dynamic';

export default async function SuperuserAdministradoresPage() {
  const context = await getCurrentClusterContext('protected');
  if (context.role !== 'SUPERUSER') {
    redirect('/login?error=forbidden');
  }

  const { administrators, clusters } = await getAdministratorsAndClustersData([
    'TENANT_ADMIN',
    'LOCAL_ADMIN',
  ]);

  return (
    <main className="min-h-screen pb-16 pt-4 text-slate-900 dark:text-white">
      <div className="mx-auto max-w-7xl px-4 md:px-8 space-y-6">
        <header className="liquid-glass-elevated rounded-[2.25rem] p-6 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-300 bg-[#0284C7]/10 dark:bg-sky-500/20">
                Platform Owner Console
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-3xl">
              Administradores de la Plataforma
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 md:text-sm">
              Audita y asigna clústeres a nivel global para administradores corporativos (TENANT_ADMIN) y locales (LOCAL_ADMIN).
            </p>
          </div>
        </header>

        <AdminMembershipsClient
          initialAdministrators={administrators}
          availableClusters={clusters}
          currentUserRole={context.role}
          currentUserClusterId={context.clusterId}
        />
      </div>
    </main>
  );
}
