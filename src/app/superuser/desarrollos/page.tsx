import Link from 'next/link';
import { ArrowUpRight, Building2, Flag, Layers, MapPin, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { getPlatformStructure } from '@/modules/tenancy/actions';
import { StructureForms } from '@/shared/components/superuser/structure-forms';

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
            Jerarquía física de los clientes: da de alta nuevos desarrollos inmobiliarios y privadas asociadas a cada tenant.
          </p>
        </header>

        <StructureForms tenants={tenantOptions} developments={developmentOptions} />

        <div className="mt-10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Estructura Actual de la Red</h2>
            <span className="text-xs text-slate-500 font-medium">
              {rows.length} privada{rows.length === 1 ? '' : 's'} mapeada{rows.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {rows.map((row) => (
              <Card
                key={`${row.tenant.id}-${row.development?.id ?? 'none'}-${row.cluster?.id ?? 'none'}`}
                className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0284C7]">
                    <Building2 size={13} />
                    {row.tenant.tradeName}
                  </span>
                  {row.cluster && (
                    <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px]">
                      Operativo
                    </Badge>
                  )}
                </div>

                <div className="mt-3">
                  {row.development ? (
                    <>
                      <h3 className="text-base font-bold text-slate-900">
                        {row.development.name}
                      </h3>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                        <MapPin size={12} />
                        {row.development.locationCity}, {row.development.locationState}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-slate-400">Sin desarrollo asignado</p>
                  )}
                </div>

                {row.cluster && (
                  <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Layers size={16} className="text-slate-600" />
                        <span className="text-sm font-bold text-slate-800">
                          {row.cluster.name}
                        </span>
                      </div>
                      <Link
                        href={`/superuser/clusters/${row.cluster.id}/flags`}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#0284C7] hover:text-[#0284C7] shadow-2xs"
                      >
                        <Flag size={12} />
                        Flags <ArrowUpRight size={12} />
                      </Link>
                    </div>
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
