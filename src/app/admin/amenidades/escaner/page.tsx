import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { getTodayAmenityCheckIns } from '@/modules/amenities/actions';
import { AmenityScanner } from '@/modules/amenities/amenity-scanner';

export const dynamic = 'force-dynamic';

export default async function AdminAmenityScannerPage() {
  const context = await getCurrentClusterContext('protected');
  if (
    !['LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER', 'CLUBHOUSE_STAFF', 'STAFF'].includes(
      context.role
    )
  ) {
    redirect('/login?error=forbidden');
  }

  const activeCluster =
    context.assignedClusters.find((c) => c.id === context.clusterId) ??
    context.assignedClusters[0];
  const clusterName = context.clusterName || activeCluster?.name || 'Senderos Mz 18 Lt 1';

  const initialCheckIns = await getTodayAmenityCheckIns();

  return (
    <div className="space-y-6 pb-16">
      {/* =========================================================================
          ENCABEZADO Y RETORNO
         ========================================================================= */}
      <header className="liquid-glass-elevated rounded-[2.25rem] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div>
          <Link
            href="/admin/amenidades"
            className="liquid-pill inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 transition-all shadow-2xs mb-2"
          >
            <ArrowLeft size={13} />
            <span>Volver a Agenda y Reservaciones</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="liquid-pill px-3 py-1 text-[11px] font-bold text-blue-800 dark:text-blue-300 bg-blue-500/15 dark:bg-blue-500/20 border-blue-500/30">
              QoreLiving · Control de Acceso
            </span>
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            Escanear QR Casa Club
          </h1>
          <p className="mt-1 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
            {clusterName} · Validación en tiempo real de solvencia, reservaciones y registro de ingresos a amenidades.
          </p>
        </div>
      </header>

      {/* COMPONENTE DE ESCANEO Y BITÁCORA */}
      <AmenityScanner clusterName={clusterName} initialCheckIns={initialCheckIns} />
    </div>
  );
}
