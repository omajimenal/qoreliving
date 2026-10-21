import { redirect } from 'next/navigation';
import { AccessScanner } from '@/modules/access-control/access-scanner';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AppShell } from '@/shared/components/AppShell';

export default async function ClubhouseScannerPage() {
  const context = await getCurrentClusterContext('protected');
  if (!['CLUBHOUSE_STAFF', 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) redirect('/login?error=forbidden');
  return <AppShell context={context}><main className="mx-auto max-w-3xl"><p className="text-sm font-semibold uppercase tracking-[0.25em] text-emerald-400">QoreLiving · Casa Club</p><h1 className="mt-2 text-3xl font-bold">Validación de acceso</h1><p className="mt-2 text-slate-400">Escanea el carnet dinámico del residente o un pase temporal.</p><div className="mt-8"><AccessScanner expectedClusterId={context.clusterId} heading="Escáner Casa Club / Alberca" /></div></main></AppShell>;
}
