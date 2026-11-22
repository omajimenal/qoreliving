import { getPlatformTenants } from '@/modules/tenancy/actions';
import { TenantManagementView } from '@/modules/tenancy/tenant-management-view';

export const dynamic = 'force-dynamic';

export default async function SuperuserTenantsPage() {
  const tenants = await getPlatformTenants();

  return (
    <main className="min-h-screen pb-16 pt-4 text-slate-900 dark:text-white">
      <div className="mx-auto max-w-7xl px-4 md:px-8 space-y-6">
        <header className="liquid-glass-elevated rounded-[2.25rem] p-6">
          <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-300 bg-[#0284C7]/10 dark:bg-sky-500/20">
            Directorio B2B
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white md:text-3xl">
            Tenants y Empresas Clientes
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Administra las empresas operadoras y desarrolladoras inmobiliarias que tienen contratada la plataforma QoreLiving.
          </p>
        </header>

        <TenantManagementView initialTenants={tenants} />
      </div>
    </main>
  );
}
