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

export const dynamic = 'force-dynamic';

export default async function SecurityBoothPage() {
  const context = await getCurrentClusterContext('protected');
  if (!['SECURITY_GUARD', 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) redirect('/login?error=forbidden');
  let unitList: Array<{ id: string; unitNumber: string }> = [
    { id: '10000000-0000-4000-8000-000000000011', unitNumber: 'Casa 01' },
    { id: '10000000-0000-4000-8000-000000000012', unitNumber: 'Casa 02' }
  ];
  let parcelRows: Awaited<ReturnType<typeof getGuardParcels>> = [];
  try {
    const results = await Promise.all([db.select({ id: units.id, unitNumber: units.unitNumber }).from(units).where(eq(units.clusterId, context.clusterId)).orderBy(units.unitNumber), getGuardParcels()]);
    if (results[0].length > 0) unitList = results[0];
    parcelRows = results[1];
  } catch (err) {
    console.warn('Advertencia DB en /seguridad/caseta:', err);
  }
  const parcels = parcelRows.map(({ parcel, unit }) => ({ id: parcel.id, courierName: parcel.courierName, trackingCode: parcel.trackingCode, unitNumber: unit.unitNumber, pickupPin: parcel.pickupPin }));
  return <AppShell context={context}><main className="mx-auto max-w-6xl"><p className="text-sm font-semibold uppercase tracking-[0.25em] text-amber-400">QoreLiving · Seguridad</p><h1 className="mt-2 text-3xl font-bold">Panel de vigilancia</h1><nav className="mt-6 flex gap-2 text-sm"><a href="#accesos" className="min-h-11 rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950">Control de accesos</a><a href="#paqueteria" className="min-h-11 rounded-xl border border-slate-700 px-4 py-3">Paquetería</a></nav><section id="accesos" className="mt-8"><AccessScanner expectedClusterId={context.clusterId} heading="Validador de visitantes y residentes" /><VisitorSearch /><p className="mt-4 text-sm text-slate-500">Puedes pegar manualmente el token de un QR para pruebas locales.</p></section><section id="paqueteria" className="mt-10"><h2 className="mb-4 text-2xl font-bold">Paquetería</h2><GuardParcels clusterId={context.clusterId} guardId={context.userId} units={unitList} parcels={parcels} /></section></main></AppShell>;
}
