import { getPlatformStructure } from '@/modules/tenancy/actions';
import { StructureManagementView } from '@/modules/tenancy/structure-management-view';

export const dynamic = 'force-dynamic';

export default async function SuperuserStructurePage() {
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
    <main className="min-h-screen pb-16 pt-4 text-slate-900 dark:text-white">
      <div className="mx-auto max-w-7xl px-4 md:px-8 space-y-6">
        <header className="liquid-glass-elevated rounded-[2.25rem] p-6">
          <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-300 bg-[#0284C7]/10 dark:bg-sky-500/20">
            Infraestructura
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white md:text-3xl">
            Desarrollos y Clústeres
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Jerarquía física de los clientes: administra desarrollos inmobiliarios y privadas asociadas a cada tenant de forma ordenada y sin duplicidades.
          </p>
        </header>

        <StructureManagementView
          rawRows={rows}
          tenants={tenantOptions}
          developments={developmentOptions}
        />
      </div>
    </main>
  );
}

