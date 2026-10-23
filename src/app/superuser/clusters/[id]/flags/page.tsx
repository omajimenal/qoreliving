import Link from 'next/link';
import { ArrowLeft, Flag } from 'lucide-react';
import { getClusterForPlatform } from '@/modules/tenancy/actions';
import { FeatureFlagsMatrix } from '@/shared/components/superuser/feature-flags-matrix';

export const dynamic = 'force-dynamic';

export default async function ClusterFlagsPage({ params }: { params: { id: string } }) {
  const { cluster, development, tenant } = await getClusterForPlatform(params.id);
  const initialFlags = {
    has_amenities: cluster.featureFlags.has_amenities,
    amenities_booking_system: cluster.featureFlags.amenities_booking_system,
    has_security_booth: cluster.featureFlags.has_security_booth,
    has_parcel_management: cluster.featureFlags.has_parcel_management,
    has_developer_warranty: cluster.featureFlags.has_developer_warranty,
    enforce_solvency_for_qr: cluster.featureFlags.enforce_solvency_for_qr,
  };

  return (
    <section className="mx-auto max-w-4xl space-y-6 pb-16">
      <Link
        href="/superuser/desarrollos"
        className="inline-flex min-h-[44px] items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
      >
        <ArrowLeft size={16} /> Volver a desarrollos
      </Link>
      <header className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex items-start gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
            <Flag size={22} />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-violet-700">
              {tenant.tradeName} · {development.name}
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              {cluster.name}
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-500 max-w-xl">
              Controla qué capacidades ve y utiliza esta privada. Los cambios se aplican en la siguiente consulta del residente.
            </p>
          </div>
        </div>
      </header>
      <FeatureFlagsMatrix clusterId={cluster.id} initialFlags={initialFlags} />
    </section>
  );
}
