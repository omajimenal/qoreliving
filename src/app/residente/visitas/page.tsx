import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { VisitorPassForm } from '@/modules/access-control/visitor-pass-form';

export default async function ResidentVisitsPage() {
  const context = await getCurrentClusterContext('resident');
  return <main className="min-h-screen bg-slate-950 p-6"><div className="mx-auto max-w-5xl"><p className="text-sm font-semibold uppercase tracking-[0.25em] text-sky-400">QoreLiving · Accesos</p><h1 className="mt-2 text-3xl font-bold">Pases de invitados</h1><p className="mt-2 text-slate-400">Genera un QR temporal para recibir visitas en tu vivienda.</p><div className="mt-8"><VisitorPassForm unitId={context.unitId ?? ''} /></div></div></main>;
}
