import { Package, Truck, ShieldCheck } from 'lucide-react';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { getResidentParcels } from '@/modules/access-control/parcels';
import { Badge } from '@/components/ui/badge';

export const dynamic = 'force-dynamic';

export default async function ResidentParcelsPage() {
  const context = await getCurrentClusterContext('resident');
  const parcelList = context.unitId ? await getResidentParcels(context.unitId) : [];

  return (
    <main className="min-h-screen bg-transparent p-3 sm:p-6 md:p-8 text-slate-900 dark:text-slate-100 pb-24">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="px-1">
          <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 liquid-glass-subtle border border-emerald-500/20 text-[11px] font-bold uppercase tracking-[0.2em] text-[#00875a] dark:text-emerald-400 mb-2">
            <span>QoreLiving</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span>Caseta</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">Mis paquetes</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Presenta el PIN de recolección en la caseta de vigilancia para retirar tu paquete.
          </p>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          {parcelList.map((parcel) => (
            <article
              key={parcel.id}
              className="rounded-[2.25rem] liquid-glass-elevated p-6 border border-white/85 dark:border-white/10 shadow-xl transition-all hover:scale-[1.01]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-800 dark:text-amber-300 shadow-xs">
                    <Package size={22} />
                  </span>
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">{parcel.courierName}</h2>
                    <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Guía: <span className="font-mono text-slate-700 dark:text-slate-300">{parcel.trackingCode ?? 'Sin referencia'}</span>
                    </p>
                  </div>
                </div>

                <Badge
                  variant="outline"
                  className="border-amber-500/30 bg-amber-50/90 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 text-[10px] font-bold liquid-pill px-3 py-0.5"
                >
                  ● En caseta
                </Badge>
              </div>

              {/* PIN DE RECOLECCIÓN EN PLACA DE ALTO CONTRASTE */}
              <div className="mt-6 rounded-2xl bg-gradient-to-br from-[#0b1b30] to-[#132a45] p-5 text-center text-white shadow-md border border-white/10 relative overflow-hidden">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-emerald-300">
                  PIN de recolección
                </p>
                <p className="mt-2 text-4xl font-black tracking-[0.35em] text-white font-mono">
                  {parcel.pickupPin}
                </p>
              </div>
            </article>
          ))}

          {parcelList.length === 0 && (
            <div className="col-span-full rounded-[2.5rem] border border-dashed border-slate-300/80 dark:border-slate-700 liquid-glass p-12 text-center shadow-xs">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-3xl bg-amber-500/15 border border-amber-400/30 text-amber-800 dark:text-amber-300 mb-3">
                <Package size={26} />
              </span>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">No tienes paquetes pendientes</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Cuando el servicio de paquetería entregue envíos en caseta a tu nombre, recibirás una notificación y el PIN aparecerá aquí.
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
