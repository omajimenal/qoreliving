import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { AccessScanner } from '@/modules/access-control/access-scanner';
import { GuardParcels } from '@/modules/access-control/guard-parcels';
import { VisitorSearch } from '@/modules/access-control/visitor-search';
import { getGuardParcels } from '@/modules/access-control/parcels';
import { units } from '@/shared/db/schema';
import { db } from '@/shared/db/client';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AppShell } from '@/shared/components/AppShell';
import { Package, ShieldCheck } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function SecurityBoothPage() {
  const context = await getCurrentClusterContext('protected');
  if (
    !['SECURITY_GUARD', 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'].includes(
      context.role
    )
  ) {
    redirect('/login?error=forbidden');
  }

  let unitList: Array<{ id: string; unitNumber: string }> = [
    { id: '10000000-0000-4000-8000-000000000011', unitNumber: 'Casa 01' },
    { id: '10000000-0000-4000-8000-000000000012', unitNumber: 'Casa 02' },
  ];
  let parcelRows: Awaited<ReturnType<typeof getGuardParcels>> = [];

  try {
    const results = await Promise.all([
      db
        .select({ id: units.id, unitNumber: units.unitNumber })
        .from(units)
        .where(eq(units.clusterId, context.clusterId))
        .orderBy(units.unitNumber),
      getGuardParcels(),
    ]);
    if (results[0].length > 0) unitList = results[0];
    parcelRows = results[1];
  } catch (err) {
    console.warn('Advertencia DB en /seguridad/caseta:', err);
  }

  const parcels = parcelRows.map(({ parcel, unit }) => ({
    id: parcel.id,
    courierName: parcel.courierName,
    trackingCode: parcel.trackingCode,
    unitNumber: unit.unitNumber,
    pickupPin: parcel.pickupPin,
  }));

  return (
    <AppShell context={context}>
      <main className="mx-auto max-w-6xl space-y-6 pb-16">
        <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">
              QoreLiving · Seguridad & Accesos
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Panel de Caseta y Vigilancia
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500">
              Control de accesos peatonales y vehiculares, validación de pases QR y custodia de paquetería.
            </p>
          </div>

          <nav className="grid grid-cols-2 sm:flex sm:items-center gap-2 text-xs w-full sm:w-auto">
            <a
              href="#accesos"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-blue-600 px-4 py-2.5 font-bold text-white shadow-sm hover:bg-blue-700 transition active:scale-[0.99] text-center"
            >
              <ShieldCheck size={16} />
              <span>Accesos</span>
            </a>
            <a
              href="#paqueteria"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition active:scale-[0.99] text-center"
            >
              <Package size={16} />
              <span>Paquetería ({parcels.length})</span>
            </a>
          </nav>
        </header>

        {/* Sección de Control de Accesos */}
        <section id="accesos" className="space-y-6">
          <AccessScanner
            expectedClusterId={context.clusterId}
            heading="Validador en Caseta de Vigilancia"
          />

          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm space-y-3">
            <h3 className="text-base font-bold text-slate-900">
              Búsqueda en Padrón de Residentes y Vehículos
            </h3>
            <p className="text-xs text-slate-500">
              Consulta inmediata por placa, número de casa o nombre del visitante registrado.
            </p>
            <VisitorSearch />
          </div>
        </section>

        {/* Sección de Paquetería */}
        <section id="paqueteria" className="pt-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Package size={20} className="text-amber-600" />
                <span>Recepción y Custodia de Paquetería</span>
              </h2>
              <p className="text-xs text-slate-500">
                Registra encomiendas y entrega con PIN de seguridad del residente.
              </p>
            </div>
          </div>

          <GuardParcels
            clusterId={context.clusterId}
            guardId={context.userId}
            units={unitList}
            parcels={parcels}
          />
        </section>
      </main>
    </AppShell>
  );
}
