import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, QrCode } from 'lucide-react';
import { AppShell } from '@/shared/components/AppShell';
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
  const clusterName = activeCluster?.name ?? 'Senderos Mz 18 Lt 1';

  const initialCheckIns = await getTodayAmenityCheckIns();

  return (
    <AppShell context={context}>
      <main className="mx-auto max-w-5xl space-y-6 pb-12">
        {/* ENCABEZADO Y RETORNO */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <Link
              href="/admin/amenidades"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition mb-1"
            >
              <ArrowLeft size={14} />
              <span>Volver a Agenda y Reservaciones</span>
            </Link>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">
              QoreLiving · Control de Acceso
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Escanear QR Casa Club
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
              Validación en tiempo real de solvencia, reservaciones y registro de ingresos a amenidades.
            </p>
          </div>
        </div>

        {/* COMPONENTE DE ESCANEO Y BITÁCORA */}
        <AmenityScanner clusterName={clusterName} initialCheckIns={initialCheckIns} />
      </main>
    </AppShell>
  );
}
