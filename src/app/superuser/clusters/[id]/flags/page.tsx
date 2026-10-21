import Link from 'next/link';
import { ArrowLeft, Flag } from 'lucide-react';
import { getClusterForPlatform } from '@/modules/tenancy/actions';
import { FeatureFlagsMatrix } from '@/shared/components/superuser/feature-flags-matrix';

export const dynamic = 'force-dynamic';

export default async function ClusterFlagsPage({ params }: { params: { id: string } }) {
  const { cluster, development, tenant } = await getClusterForPlatform(params.id);
  const initialFlags = { has_amenities: cluster.featureFlags.has_amenities, amenities_booking_system: cluster.featureFlags.amenities_booking_system, has_security_booth: cluster.featureFlags.has_security_booth, has_parcel_management: cluster.featureFlags.has_parcel_management, has_developer_warranty: cluster.featureFlags.has_developer_warranty, enforce_solvency_for_qr: cluster.featureFlags.enforce_solvency_for_qr };
  return <section><Link href="/superuser/desarrollos" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"><ArrowLeft size={16} /> Volver a desarrollos</Link><header className="mt-6 mb-8"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-400/10 text-violet-300"><Flag size={22} /></span><div><p className="text-xs uppercase tracking-[0.2em] text-violet-300">{tenant.tradeName} · {development.name}</p><h2 className="mt-1 text-3xl font-bold tracking-tight">{cluster.name}</h2></div></div><p className="mt-4 max-w-2xl text-sm text-slate-400">Controla qué capacidades ve y utiliza esta privada. Los cambios se aplican en la siguiente consulta del residente.</p></header><FeatureFlagsMatrix clusterId={cluster.id} initialFlags={initialFlags} /></section>;
}
