import { getPlatformTenants } from '@/modules/tenancy/actions';
import { TenantManagementView } from '@/modules/tenancy/tenant-management-view';

export const dynamic = 'force-dynamic';

export default async function SuperuserTenantsPage() {
  const tenants = await getPlatformTenants();

  return (
    <main className="min-h-screen bg-[#F8FAFC] pb-16 pt-4 text-slate-900">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <header className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0284C7]">
            QoreLiving · Directorio B2B
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
            Tenants y Empresas Clientes
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Administra las empresas operadoras y desarrolladoras inmobiliarias que tienen contratada la plataforma QoreLiving.
          </p>
        </header>

        <TenantManagementView initialTenants={tenants} />
      </div>
    </main>
  );
}
