import Link from 'next/link';
import { Activity, Building2, ChevronRight, ShieldCheck, Users } from 'lucide-react';
import { redirect } from 'next/navigation';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AppShell } from '@/shared/components/AppShell';

export const dynamic = 'force-dynamic';

export default async function TenantHubPage() {
  const context = await getCurrentClusterContext('protected');
  if (!['TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) redirect('/login?error=forbidden');

  const clustersCount = context.assignedClusters.length || 1;

  const cards = [
    {
      href: '/tenant/garantias',
      shortLabel: 'Garantías',
      label: 'Garantías y Postventa',
      description: 'Consola de folios oficiales, cuadrillas y vicios ocultos.',
      metricMobile: 'Bandeja activa',
      metric: 'Bandeja de folios activa',
      icon: ShieldCheck,
      tone: 'bg-amber-50 text-amber-700',
    },
    {
      href: '/tenant/clusters',
      shortLabel: 'Proyectos',
      label: 'Desarrollos y Clústeres',
      description: 'Supervisa la entrega y configuración de tus privadas.',
      metricMobile: `${clustersCount} clústeres`,
      metric: `${clustersCount} clúster${clustersCount === 1 ? '' : 'es'} asignado${clustersCount === 1 ? '' : 's'}`,
      icon: Building2,
      tone: 'bg-blue-50 text-blue-700',
    },
    {
      href: '/admin/residentes',
      shortLabel: 'Entregas',
      label: 'Padrón y Ocupación',
      description: 'Expedientes de propietarios y actas de entrega.',
      metricMobile: 'Al día',
      metric: 'Seguimiento de ocupación activo',
      icon: Users,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      href: '/tenant/administradores',
      shortLabel: 'Multiclúster',
      label: 'Administradores y Clústeres',
      description: 'Asigna múltiples privadas y manzanas a tus administradores locales.',
      metricMobile: 'Multiclúster',
      metric: 'Asignación de privadas y manzanas',
      icon: Users,
      tone: 'bg-indigo-50 text-indigo-700',
    },
  ];

  return (
    <AppShell context={context}>
      <section className="mx-auto max-w-5xl space-y-4 md:space-y-6 pb-12">
        <header className="liquid-glass-elevated rounded-[2.25rem] p-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 bg-amber-500/10 dark:bg-amber-500/20">
                Tenant Desarrollador
              </span>
            </div>
            <h1 className="mt-2 text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Operación y Postventa
            </h1>
            <p className="mt-1 text-xs md:text-sm text-slate-500 dark:text-slate-400">
              Gestiona garantías de obra, seguimiento de propietarios y desarrollos residenciales.
            </p>
          </div>
        </header>

        {/* GRID 2x2 HÍBRIDO (TILES COMPACTOS EN MÓVIL, CARDS COMPLETAS EN DESKTOP) */}
        <div className="grid grid-cols-2 md:grid-cols-2 gap-3 md:gap-5">
          {cards.map(({ href, shortLabel, label, description, metricMobile, metric, icon: Icon, tone }) => (
            <Link
              href={href as never}
              key={label}
              className="liquid-glass-elevated rounded-[2rem] p-4.5 sm:p-6 transition-all duration-200 hover:border-amber-400/40 dark:hover:border-amber-400/40 hover:shadow-lg active:scale-[0.98] flex flex-col items-center justify-center text-center min-h-[135px] md:items-start md:text-left md:justify-between md:min-h-[165px] group cursor-pointer"
            >
              <div className="flex flex-col items-center md:items-start w-full">
                {/* BURBUJA DE ÍCONO */}
                <span className={`w-11 h-11 md:w-10 md:h-10 rounded-2xl md:rounded-xl flex items-center justify-center mb-1.5 md:mb-3 shrink-0 ${tone} dark:bg-white/10 dark:text-amber-400 transition-transform group-hover:scale-105`}>
                  <Icon size={20} strokeWidth={1.8} />
                </span>

                {/* TÍTULO CONCISO EN MÓVIL / COMPLETO EN DESKTOP */}
                <h2 className="text-sm md:text-base font-bold tracking-tight text-slate-900 dark:text-white transition-colors group-hover:text-amber-700 dark:group-hover:text-amber-300 line-clamp-1 md:line-clamp-none">
                  <span className="md:hidden">{shortLabel}</span>
                  <span className="hidden md:inline">{label}</span>
                </h2>

                {/* DESCRIPCIÓN SECUNDARIA (OCULTA EN MÓVIL) */}
                <p className="hidden md:block text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {description}
                </p>
              </div>

              {/* MÉTRICA / PIE */}
              <div className="w-full mt-auto pt-1 md:pt-3 md:border-t md:border-slate-200/50 dark:md:border-white/10 flex items-center justify-center md:justify-between">
                <span className="text-xs md:text-sm font-semibold text-slate-700 dark:text-slate-300">
                  <span className="md:hidden">{metricMobile}</span>
                  <span className="hidden md:inline">{metric}</span>
                </span>
                <ChevronRight className="hidden md:block h-4 w-4 text-slate-400 dark:text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-600 dark:group-hover:text-amber-400" />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
