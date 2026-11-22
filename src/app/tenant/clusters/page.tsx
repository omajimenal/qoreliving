import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Building2, Plus, Users } from 'lucide-react';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AppShell } from '@/shared/components/AppShell';
import { getPlatformStructure } from '@/modules/tenancy/actions';
import { StructureManagementView } from '@/modules/tenancy/structure-management-view';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function TenantClustersPage() {
  const context = await getCurrentClusterContext('protected');
  if (!['TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) {
    redirect('/login?error=forbidden');
  }

  const rows = await getPlatformStructure();

  const tenantOptions = rows.reduce<Array<{ id: string; tradeName: string }>>((result, row) => {
    if (!result.some((tenant) => tenant.id === row.tenant.id)) {
      result.push({ id: row.tenant.id, tradeName: row.tenant.tradeName });
    }
    return result;
  }, []);

  const developmentOptions = rows.reduce<Array<{ id: string; name: string; tenantId: string }>>((result, row) => {
    if (row.development && !result.some((development) => development.id === row.development?.id)) {
      result.push({
        id: row.development.id,
        name: row.development.name,
        tenantId: row.tenant.id,
      });
    }
    return result;
  }, []);

  return (
    <AppShell context={context}>
      <section className="mx-auto max-w-7xl space-y-6 pb-16">
        <header className="liquid-glass-elevated rounded-[2.25rem] p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 bg-blue-500/10 dark:bg-blue-500/20">
                Tenant & Desarrollos
              </span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Desarrollos y Clústeres
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
              Supervisa la estructura de tus desarrollos inmobiliarios y privadas asociadas. Asigna administradores locales para operar cada clúster.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/tenant/administradores"
              className="liquid-pill inline-flex min-h-[44px] items-center gap-2 border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-500/10 px-5 py-2.5 text-xs sm:text-sm font-semibold text-indigo-700 dark:text-indigo-300 shadow-xs hover:bg-indigo-100/80 dark:hover:bg-indigo-500/20 transition active:scale-[0.99]"
            >
              <Users size={16} />
              <span>Asignar Administradores</span>
            </Link>
          </div>
        </header>

        <StructureManagementView
          rawRows={rows}
          tenants={tenantOptions}
          developments={developmentOptions}
        />
      </section>
    </AppShell>
  );
}
