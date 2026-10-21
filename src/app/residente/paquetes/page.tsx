import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { getResidentParcels } from '@/modules/access-control/parcels';

export const dynamic = 'force-dynamic';

export default async function ResidentParcelsPage() {
  const context = await getCurrentClusterContext('resident');
  const parcelList = context.unitId ? await getResidentParcels(context.unitId) : [];
  return <main className="min-h-screen bg-slate-950 p-6"><div className="mx-auto max-w-4xl"><p className="text-sm font-semibold uppercase tracking-[0.25em] text-sky-400">QoreLiving · Caseta</p><h1 className="mt-2 text-3xl font-bold">Mis paquetes</h1><p className="mt-2 text-slate-400">Presenta el PIN en vigilancia para recoger tu paquete.</p><div className="mt-8 grid gap-4 md:grid-cols-2">{parcelList.map((parcel) => <article className="rounded-2xl border border-sky-500/30 bg-slate-900 p-6" key={parcel.id}><div className="flex items-start justify-between"><div><h2 className="text-xl font-semibold">{parcel.courierName}</h2><p className="mt-1 text-sm text-slate-400">Guía: {parcel.trackingCode ?? 'Sin referencia'}</p></div><span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs text-amber-300">En caseta</span></div><div className="mt-6 rounded-xl bg-sky-500/10 p-5 text-center"><p className="text-xs uppercase tracking-[0.25em] text-sky-300">PIN de recolección</p><p className="mt-2 text-4xl font-black tracking-[0.35em] text-white">{parcel.pickupPin}</p></div></article>)}{parcelList.length === 0 && <p className="rounded-2xl border border-dashed border-slate-700 p-8 text-slate-400">No tienes paquetes pendientes.</p>}</div></div></main>;
}
