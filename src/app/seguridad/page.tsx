import Link from 'next/link';
import { CarFront, Package, QrCode, Search } from 'lucide-react';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { parcels, units } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AppShell } from '@/shared/components/AppShell';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function SecurityHubPage() {
  const context = await getCurrentClusterContext('protected');
  if (!['SECURITY_GUARD', 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) redirect('/login?error=forbidden');
  let unitMetric = [{ count: 5 }];
  let parcelMetric = [{ count: 0 }];
  try {
    const results = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(units).where(eq(units.clusterId, context.clusterId)),
      db.select({ count: sql<number>`count(*)::int` }).from(parcels).innerJoin(units, eq(units.id, parcels.unitId)).where(and(eq(units.clusterId, context.clusterId), inArray(parcels.status, ['IN_GUARD_BOOTH', 'IN_VAULT'])))
    ]);
    unitMetric = results[0];
    parcelMetric = results[1];
  } catch (err) {
    console.warn('Advertencia DB en /seguridad:', err);
  }
  return <AppShell context={context}><section className="mx-auto max-w-5xl"><header className="mb-8"><p className="text-sm font-semibold uppercase tracking-[0.25em] text-amber-400">QoreLiving · Seguridad</p><h2 className="mt-2 text-3xl font-bold">Centro de caseta</h2><p className="mt-2 text-slate-400">Operación de accesos, placas y paquetería de la privada.</p></header><div className="grid gap-4 md:grid-cols-2"><Link href="/seguridad/caseta#accesos" className="group rounded-2xl border border-slate-800 bg-slate-900 p-6 transition-all duration-150 hover:-translate-y-0.5 hover:border-sky-500/40"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-sky-400/10 text-sky-300"><QrCode size={24} /></span><h3 className="mt-5 text-lg font-bold group-hover:text-sky-300">Validador de accesos / placas</h3><p className="mt-2 text-sm text-slate-400">Escanea QR de residentes, visitas y busca autos por casa.</p><p className="mt-5 text-sm font-semibold text-slate-200"><Search className="mr-1 inline" size={15} />{Number(unitMetric[0]?.count ?? 0)} unidades en padrón</p></Link><Link href="/seguridad/caseta#paqueteria" className="group rounded-2xl border border-slate-800 bg-slate-900 p-6 transition-all duration-150 hover:-translate-y-0.5 hover:border-orange-500/40"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-400/10 text-orange-300"><Package size={24} /></span><h3 className="mt-5 text-lg font-bold group-hover:text-orange-300">Recepción y despacho</h3><p className="mt-2 text-sm text-slate-400">Registra paquetes y valida el PIN de entrega del vecino.</p><p className="mt-5 text-sm font-semibold text-orange-200">{Number(parcelMetric[0]?.count ?? 0)} paquetes pendientes</p></Link></div><div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-400/10 text-indigo-300"><CarFront size={20} /></span><div><p className="font-semibold">Operación con trazabilidad</p><p className="mt-1 text-xs text-slate-500">Cada despacho se valida contra la unidad y la sesión de guardia activa.</p></div></div></div></section></AppShell>;
}
