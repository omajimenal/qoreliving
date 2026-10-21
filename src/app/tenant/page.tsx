import Link from 'next/link';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { redirect } from 'next/navigation';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AppShell } from '@/shared/components/AppShell';

export default async function TenantHubPage() {
  const context = await getCurrentClusterContext('protected');
  if (!['TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) redirect('/login?error=forbidden');
  return <AppShell context={context}><section className="mx-auto max-w-5xl"><header className="mb-8"><p className="text-sm font-semibold uppercase tracking-[0.25em] text-amber-400">QoreLiving · Tenant</p><h2 className="mt-2 text-3xl font-bold">Operación de postventa</h2><p className="mt-2 text-slate-400">Gestiona garantías de obra y seguimiento de residentes en tus desarrollos.</p></header><Link href="/tenant/garantias" className="group block max-w-xl rounded-2xl border border-slate-800 bg-slate-900 p-6 transition-all duration-150 hover:-translate-y-0.5 hover:border-amber-500/40"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-400/10 text-amber-300"><ShieldCheck size={24} /></span><h3 className="mt-5 text-lg font-bold group-hover:text-amber-300">Garantías y Postventa</h3><p className="mt-2 text-sm text-slate-400">Consola de folios oficiales, cuadrillas y resolución de vicios ocultos.</p><span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-amber-200">Abrir bandeja <ArrowUpRight size={15} /></span></Link></section></AppShell>;
}
