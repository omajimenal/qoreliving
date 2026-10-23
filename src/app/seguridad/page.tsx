import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Clock, Package, QrCode, ShieldCheck, Users } from 'lucide-react';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { parcels, units } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AppShell } from '@/shared/components/AppShell';

export const dynamic = 'force-dynamic';

export default async function SecurityHubPage() {
  const context = await getCurrentClusterContext('protected');
  if (
    !['SECURITY_GUARD', 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'].includes(
      context.role
    )
  ) {
    redirect('/login?error=forbidden');
  }

  let unitMetric = [{ count: 0 }];
  let parcelMetric = [{ count: 0 }];

  try {
    const results = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(units)
        .where(eq(units.clusterId, context.clusterId)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(parcels)
        .innerJoin(units, eq(units.id, parcels.unitId))
        .where(
          and(
            eq(units.clusterId, context.clusterId),
            inArray(parcels.status, ['IN_GUARD_BOOTH', 'IN_VAULT'])
          )
        ),
    ]);
    unitMetric = results[0];
    parcelMetric = results[1];
  } catch (err) {
    console.warn('Advertencia DB en /seguridad:', err);
  }

  const totalUnits = Number(unitMetric[0]?.count ?? 0);
  const pendingParcels = Number(parcelMetric[0]?.count ?? 0);

  return (
    <AppShell context={context}>
      <section className="mx-auto max-w-lg md:max-w-4xl space-y-4 sm:space-y-6">
        {/* ENCABEZADO LIMPIO EXECUTIVE LIGHT */}
        <header className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
              QoreLiving · Seguridad
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Centro de Caseta
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
              Control de accesos y vigilancia activa de la privada.
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200/80 px-3 py-1.5 text-xs font-semibold text-emerald-700">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <span>Guardia en turno</span>
          </div>
        </header>

        {/* CUADRÍCULA COMPACTA 2X2 NATIVA PARA MÓVIL */}
        <div className="grid grid-cols-2 gap-3 w-full">
          {/* 1. Validador QR / Placas */}
          <Link
            href="/seguridad/caseta"
            className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all duration-150 hover:border-emerald-300 hover:shadow-md active:scale-[0.98] min-h-[110px] sm:min-h-[125px]"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition-colors group-hover:bg-emerald-100">
                <QrCode size={20} />
              </span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                Cámara
              </span>
            </div>
            <div className="mt-3">
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                Escanear Acceso
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Cámara y Placas
              </p>
            </div>
          </Link>

          {/* 2. Paquetería */}
          <Link
            href="/seguridad/caseta#paqueteria"
            className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all duration-150 hover:border-amber-300 hover:shadow-md active:scale-[0.98] min-h-[110px] sm:min-h-[125px]"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 transition-colors group-hover:bg-amber-100">
                <Package size={20} />
              </span>
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                {pendingParcels} pendientes
              </span>
            </div>
            <div className="mt-3">
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-amber-700 transition-colors">
                Paquetería
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Custodia y Entrega
              </p>
            </div>
          </Link>

          {/* 3. Padrón Residentes */}
          <Link
            href="/seguridad/caseta#accesos"
            className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all duration-150 hover:border-sky-300 hover:shadow-md active:scale-[0.98] min-h-[110px] sm:min-h-[125px]"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 transition-colors group-hover:bg-sky-100">
                <Users size={20} />
              </span>
              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                {totalUnits > 0 ? `${totalUnits} casas` : 'Directorio'}
              </span>
            </div>
            <div className="mt-3">
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-sky-700 transition-colors">
                Directorio
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Búsqueda rápida
              </p>
            </div>
          </Link>

          {/* 4. Bitácora Hoy */}
          <Link
            href="/seguridad/caseta"
            className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all duration-150 hover:border-indigo-300 hover:shadow-md active:scale-[0.98] min-h-[110px] sm:min-h-[125px]"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-100">
                <ShieldCheck size={20} />
              </span>
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                En vivo
              </span>
            </div>
            <div className="mt-3">
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">
                Monitoreo
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Carriles y Bitácora
              </p>
            </div>
          </Link>
        </div>

        {/* RESUMEN RÁPIDO DE OPERACIÓN */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 font-bold">
                <Clock size={18} />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Operación y Bitácora Activa
                </p>
                <p className="text-[11px] text-slate-500">
                  Validación QR en tiempo real con trazabilidad por carril y guardia.
                </p>
              </div>
            </div>
            <Link
              href="/seguridad/caseta"
              className="hidden sm:inline-flex items-center gap-1 rounded-xl bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
            >
              <span>Ir a Caseta</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
