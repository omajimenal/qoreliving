import { Building2, CircleDollarSign, Home, ShieldCheck } from 'lucide-react';
import { getPlatformOverviewMetrics } from '@/modules/tenancy/actions';

export const dynamic = 'force-dynamic';

export default async function PlatformMetricsPage() {
  const metrics = await getPlatformOverviewMetrics();
  const cards = [
    { label: 'Unidades habitacionales', value: metrics.units.toLocaleString('es-MX'), note: 'Casas registradas en la plataforma', icon: Home, tone: 'text-sky-300 bg-sky-400/10' },
    { label: 'Ingresos condominales reportados', value: `$${Number(metrics.reportedRevenue).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`, note: 'Recibos de cuotas marcados como pagados', icon: CircleDollarSign, tone: 'text-emerald-300 bg-emerald-400/10' },
    { label: 'Privadas activas', value: metrics.clusters.toLocaleString('es-MX'), note: `${metrics.activeTenants} tenant${metrics.activeTenants === 1 ? '' : 's'} activo${metrics.activeTenants === 1 ? '' : 's'}`, icon: Building2, tone: 'text-violet-300 bg-violet-400/10' },
    { label: 'Solvencia global', value: `${metrics.solvencyRate.toFixed(1)}%`, note: 'Unidades al corriente', icon: ShieldCheck, tone: 'text-amber-300 bg-amber-400/10' }
  ];
  return <section><header className="mb-8"><p className="text-sm font-semibold uppercase tracking-[0.25em] text-violet-400">Métricas globales</p><h2 className="mt-2 text-3xl font-bold tracking-tight">Visión operativa de QoreLiving</h2><p className="mt-2 max-w-2xl text-sm text-slate-400">Monitorea la salud de la red residencial y el crecimiento de empresas, desarrollos y privadas.</p></header><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(({ label, value, note, icon: Icon, tone }) => <article key={label} className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex items-center justify-between"><p className="text-sm text-slate-400">{label}</p><span className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}><Icon size={20} /></span></div><p className="mt-6 text-3xl font-bold tracking-tight">{value}</p><p className="mt-2 text-xs text-slate-500">{note}</p></article>)}</div><div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-6"><p className="text-sm font-semibold">Estado de la plataforma</p><div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400" style={{ width: `${Math.min(metrics.solvencyRate, 100)}%` }} /></div><p className="mt-3 text-xs text-slate-500">La tasa de solvencia se calcula en tiempo real desde las unidades registradas.</p></div></section>;
}
