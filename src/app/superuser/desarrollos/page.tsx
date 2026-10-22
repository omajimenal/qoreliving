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
    <main className="min-h-screen bg-[#F8FAFC] pb-16 pt-4 text-slate-900">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <header className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0284C7]">
            QoreLiving · Infraestructura
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
            Desarrollos y Clústeres
          </h1>
          <p className="mt-1 text-sm text-slate-500">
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

