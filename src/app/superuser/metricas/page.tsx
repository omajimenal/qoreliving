import Link from 'next/link';
import {
  Activity,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Flag,
  Globe2,
  Layers,
  PauseCircle,
  PlayCircle,
  Server,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { getPlatformOverviewMetrics, getPlatformTenants } from '@/modules/tenancy/actions';
import { TenantManagementView } from '@/modules/tenancy/tenant-management-view';

export const dynamic = 'force-dynamic';

export default async function PlatformMetricsPage() {
  const [metrics, tenants] = await Promise.all([
    getPlatformOverviewMetrics(),
    getPlatformTenants(),
  ]);

  const retentionBadge =
    metrics.retentionRate !== null
      ? `Retención ${metrics.retentionRate}%`
      : metrics.totalTenants > 0
      ? 'Retención 100%'
      : 'Sin empresas';

  const cards = [
    {
      shortLabel: 'MRR SaaS',
      label: 'MRR Plataforma',
      value: `$${metrics.mrr.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN`,
      valueMobile: `$${metrics.mrr.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
      note: `ARR Proyectado: $${metrics.arr.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN`,
      icon: DollarSign,
      tone: 'bg-emerald-50 text-emerald-700',
      badge: metrics.mrr > 0 ? 'Tarifa Activa' : '$0.00 Base',
      badgeTone: 'bg-emerald-100 text-emerald-800',
    },
    {
      shortLabel: 'Tenants B2B',
      label: 'Empresas Clientes',
      value: `${metrics.totalTenants} Empresas`,
      valueMobile: `${metrics.totalTenants} Empresas`,
      note: `${metrics.activeTenants} activas · ${metrics.suspendedTenants} suspendida${metrics.suspendedTenants === 1 ? '' : 's'}`,
      icon: Building2,
      tone: 'bg-sky-50 text-[#0284C7]',
      badge: retentionBadge,
      badgeTone: 'bg-sky-100 text-sky-800',
    },
    {
      shortLabel: 'Clústeres',
      label: 'Ecosistema Residencial',
      value: `${metrics.totalClusters} Clústeres`,
      valueMobile: `${metrics.totalClusters} Clústeres`,
      note: `${metrics.totalDevelopments} desarrollos · ${metrics.totalUnits} viviendas (${metrics.occupiedUnits} ocupadas)`,
      icon: Layers,
      tone: 'bg-violet-50 text-violet-700',
      badge: `${metrics.totalUnits} Viviendas`,
      badgeTone: 'bg-violet-100 text-violet-800',
    },
    {
      shortLabel: 'Actividad Real',
      label: 'Actividad de Plataforma',
      value: `${metrics.validatedQrScans.toLocaleString('es-MX')} Accesos QR`,
      valueMobile: `${metrics.validatedQrScans.toLocaleString('es-MX')} QR`,
      note: `${metrics.reconciledPayments.toLocaleString('es-MX')} recibos emitidos · ${metrics.activePushDevices.toLocaleString('es-MX')} push activos`,
      icon: Activity,
      tone: 'bg-amber-50 text-amber-700',
      badge: `${metrics.reconciledPayments} Recibos`,
      badgeTone: 'bg-amber-100 text-amber-800',
    },
  ];

  return (
    <main className="min-h-screen pb-16 pt-4 text-slate-900 dark:text-white">
      <div className="mx-auto max-w-7xl px-4 md:px-8 space-y-6">
        {/* Cabecera del Platform Owner */}
        <div className="liquid-glass-elevated rounded-[2.25rem] p-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-300 bg-[#0284C7]/10 dark:bg-sky-500/20">
                Platform Owner Console · Métricas
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-3xl">
              Métricas y Consola Central de la Plataforma
            </h1>
            <p className="mt-1 text-xs md:text-sm text-slate-500 dark:text-slate-400">
              Gestión B2B: ingresos de suscripción SaaS, empresas cliente y monitoreo de la red residencial.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/superuser/desarrollos"
              className="liquid-pill inline-flex min-h-[44px] items-center gap-2 border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/10 px-5 text-xs md:text-sm font-semibold text-slate-700 dark:text-slate-200 shadow-sm transition hover:border-[#0284C7] dark:hover:border-sky-400 hover:text-[#0284C7] dark:hover:text-sky-400 active:scale-[0.99]"
            >
              <Flag size={16} />
              Desarrollos y Clústeres
            </Link>
          </div>
        </div>

        {/* KPIs de Negocio SaaS - GRID 2x2 HÍBRIDO (TILES EN MÓVIL, CARDS EN DESKTOP) */}
        <section className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-[2rem] liquid-glass-elevated p-4.5 sm:p-5 shadow-sm hover:border-[#0284C7]/40 dark:hover:border-sky-400/40 hover:shadow-lg active:scale-[0.98] transition-all flex flex-col items-center justify-center text-center min-h-[135px] md:items-start md:text-left md:justify-between md:min-h-[160px] group cursor-pointer"
              >
                <div className="flex flex-col items-center md:items-start w-full">
                  <div className="flex items-center justify-between w-full mb-1.5 md:mb-3">
                    <span
                      className={`w-11 h-11 md:w-10 md:h-10 rounded-2xl md:rounded-xl flex items-center justify-center shrink-0 ${card.tone} dark:bg-white/10 dark:text-sky-400 transition-transform group-hover:scale-105`}
                    >
                      <Icon size={20} strokeWidth={1.8} />
                    </span>
                    <span
                      className={`hidden md:inline-flex liquid-pill px-2.5 py-0.5 text-[10px] font-bold ${card.badgeTone} dark:bg-white/10 dark:text-slate-200`}
                    >
                      {card.badge}
                    </span>
                  </div>

                  <h2 className="text-sm md:text-base font-bold tracking-tight text-slate-900 dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors line-clamp-1 md:line-clamp-none">
                    <span className="md:hidden">{card.shortLabel}</span>
                    <span className="hidden md:inline">{card.label}</span>
                  </h2>

                  <p className="hidden md:block text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {card.note}
                  </p>
                </div>

                <div className="w-full mt-auto pt-1 md:pt-3 md:border-t md:border-slate-200/50 dark:md:border-white/10 flex items-center justify-center md:justify-between">
                  <span className="text-xs md:text-sm font-semibold text-slate-800 dark:text-slate-200">
                    <span className="md:hidden">{card.valueMobile}</span>
                    <span className="hidden md:inline">{card.value}</span>
                  </span>
                  <span className="hidden md:inline-block text-xs text-slate-400 dark:text-slate-500">
                    {card.badge}
                  </span>
                </div>
              </div>
            );
          })}
        </section>

        {/* Sección Principal: Gestión de Tenants (Altas, Bajas y Suspensión) */}
        <section className="space-y-4 pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Empresas Administradoras y Constructoras (Tenants)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Controla el estado operativo de cada cliente. Suspende o reactiva licencias según el estatus de su suscripción.
              </p>
            </div>
          </div>

          <TenantManagementView initialTenants={tenants} />
        </section>

        {/* Panel de Infraestructura y Licenciamiento */}
        <section className="pt-6 grid gap-5 md:grid-cols-3">
          <div className="rounded-[2.25rem] liquid-glass p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-sky-500/10 text-[#0284C7] dark:text-sky-400">
                <Server size={20} />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Infraestructura Cloud</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">PostgreSQL Multi-Tenant</p>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Base de datos multi-tenant aislada lógicamente con políticas de aislamiento de datos y claves JWT de firma simétrica por clúster.
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Conexión DB activa y auditada
            </div>
          </div>

          <div className="rounded-[2.25rem] liquid-glass p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                <CreditCard size={20} />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Facturación SaaS</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Cobro por Plan & Clúster</p>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Esquema de licenciamiento mensual por tenant. En caso de suspensión por mora, el acceso a administradores, guardias y residentes se bloquea de forma inmediata.
            </p>
            <div className="mt-4 text-xs font-semibold text-slate-700 dark:text-slate-300">
              MRR Actual: ${(metrics.mrr).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN
            </div>
          </div>

          <div className="rounded-[2.25rem] liquid-glass p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-500/10 text-violet-700 dark:text-violet-400">
                <Globe2 size={20} />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Red Residencial Qore</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Ecosistema Integrado</p>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Soporte para desarrollos horizontales y verticales: garitas de seguridad, taquillas de paquetería y control de amenidades con QR seguro.
            </p>
            <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-violet-700 dark:text-violet-300">
              <Sparkles size={14} /> Red en expansión
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
