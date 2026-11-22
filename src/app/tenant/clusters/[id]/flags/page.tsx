import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, Flag, Sliders } from 'lucide-react';
import { getClusterForPlatform } from '@/modules/tenancy/actions';
import { FeatureFlagsMatrix } from '@/shared/components/superuser/feature-flags-matrix';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AppShell } from '@/shared/components/AppShell';

export const dynamic = 'force-dynamic';

export default async function TenantClusterFlagsPage({
  params,
}: {
  params: { id: string };
}) {
  const context = await getCurrentClusterContext('protected');
  if (!['TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) {
    redirect('/login?error=forbidden');
  }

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
    <AppShell context={context}>
      <section className="mx-auto max-w-4xl space-y-6 pb-16">
        <div>
          <Link
            href="/tenant/clusters"
            className="inline-flex min-h-[44px] items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft size={16} />
            <span>Volver a Clústeres y Desarrollos</span>
          </Link>
        </div>

        <header className="liquid-glass-elevated rounded-[2.25rem] p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blue-500/10 text-blue-700 dark:text-blue-400">
                <Sliders size={22} />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  {tenant.tradeName} · {development.name}
                </p>
                <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {cluster.name}
                </h1>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-xl">
                  Configura los módulos operativos y restricciones activas para esta privada. Los cambios surten efecto de inmediato para administradores y residentes.
                </p>
              </div>
            </div>

            <div className="self-start sm:self-center">
              <span className="liquid-pill inline-flex items-center gap-1.5 px-3.5 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 dark:bg-emerald-500/20 border border-emerald-500/20 dark:border-emerald-500/30">
                <Flag size={13} />
                <span>Feature Flags</span>
              </span>
            </div>
          </div>
        </header>

        <FeatureFlagsMatrix clusterId={cluster.id} initialFlags={initialFlags} />
      </section>
    </AppShell>
  );
}
