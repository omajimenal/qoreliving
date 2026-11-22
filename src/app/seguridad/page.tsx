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
      <section className="mx-auto max-w-lg md:max-w-4xl space-y-4 sm:space-y-6 pb-12">
        {/* ENCABEZADO LIQUID GLASS */}
        <header className="liquid-glass-elevated rounded-[2.25rem] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 bg-blue-500/10 dark:bg-blue-500/20">
                Seguridad & Vigilancia
              </span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Centro de Caseta
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Control de accesos y vigilancia activa de la privada.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 dark:border-emerald-500/30 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 self-start sm:self-center shadow-xs">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <span>Guardia en turno activo</span>
          </div>
        </header>

        {/* CUADRÍCULA COMPACTA 2X2 NATIVA PARA MÓVIL */}
        <div className="grid grid-cols-2 gap-3.5 w-full">
          {/* 1. Validador QR / Placas */}
          <Link
            href="/seguridad/caseta"
            className="group flex flex-col justify-between liquid-glass-elevated rounded-[2rem] p-5 transition-all duration-200 hover:border-emerald-400/40 dark:hover:border-emerald-400/40 hover:shadow-lg active:scale-[0.98] min-h-[125px] sm:min-h-[140px]"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 transition-transform group-hover:scale-105">
                <QrCode size={22} />
              </span>
              <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 dark:bg-emerald-500/20">
                Cámara
              </span>
            </div>
            <div className="mt-3">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                Escanear Acceso
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Cámara y Placas
              </p>
            </div>
          </Link>

          {/* 2. Paquetería */}
          <Link
            href="/seguridad/caseta#paqueteria"
            className="group flex flex-col justify-between liquid-glass-elevated rounded-[2rem] p-5 transition-all duration-200 hover:border-amber-400/40 dark:hover:border-amber-400/40 hover:shadow-lg active:scale-[0.98] min-h-[125px] sm:min-h-[140px]"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 transition-transform group-hover:scale-105">
                <Package size={22} />
              </span>
              <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-500/10 dark:bg-amber-500/20">
                {pendingParcels} pendientes
              </span>
            </div>
            <div className="mt-3">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                Paquetería
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Custodia y Entrega
              </p>
            </div>
          </Link>

          {/* 3. Padrón Residentes */}
          <Link
            href="/seguridad/caseta#accesos"
            className="group flex flex-col justify-between liquid-glass-elevated rounded-[2rem] p-5 transition-all duration-200 hover:border-sky-400/40 dark:hover:border-sky-400/40 hover:shadow-lg active:scale-[0.98] min-h-[125px] sm:min-h-[140px]"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400 transition-transform group-hover:scale-105">
                <Users size={22} />
              </span>
              <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300 bg-sky-500/10 dark:bg-sky-500/20">
                {totalUnits > 0 ? `${totalUnits} casas` : 'Directorio'}
              </span>
            </div>
            <div className="mt-3">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                Directorio
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Búsqueda rápida
              </p>
            </div>
          </Link>

          {/* 4. Bitácora Hoy */}
          <Link
            href="/seguridad/caseta"
            className="group flex flex-col justify-between liquid-glass-elevated rounded-[2rem] p-5 transition-all duration-200 hover:border-indigo-400/40 dark:hover:border-indigo-400/40 hover:shadow-lg active:scale-[0.98] min-h-[125px] sm:min-h-[140px]"
          >
            <div className="flex items-center justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 transition-transform group-hover:scale-105">
                <ShieldCheck size={22} />
              </span>
              <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-500/10 dark:bg-indigo-500/20">
                En vivo
              </span>
            </div>
            <div className="mt-3">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                Monitoreo
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Carriles y Bitácora
              </p>
            </div>
          </Link>
        </div>

        {/* RESUMEN RÁPIDO DE OPERACIÓN */}
        <div className="liquid-glass rounded-[2rem] p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-900 dark:bg-white/10 text-white font-bold shadow-xs">
                <Clock size={19} />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Operación y Bitácora Activa
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Validación QR en tiempo real con trazabilidad por carril y guardia.
                </p>
              </div>
            </div>
            <Link
              href="/seguridad/caseta"
              className="hidden sm:inline-flex items-center gap-1.5 liquid-pill px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/10 transition"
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
