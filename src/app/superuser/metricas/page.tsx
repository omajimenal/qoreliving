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

  const cards = [
    {
      label: 'MRR Plataforma (Ingresos SaaS)',
      value: `$${metrics.mrr.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN`,
      note: `ARR Proyectado: $${metrics.arr.toLocaleString('es-MX')} MXN`,
      icon: DollarSign,
      tone: 'text-emerald-700 bg-emerald-50 border-emerald-200',
      badge: '+14.2% MoM',
      badgeTone: 'bg-emerald-100 text-emerald-800',
    },
    {
      label: 'Empresas Clientes (Tenants)',
      value: `${metrics.totalTenants} Empresas`,
      note: `${metrics.activeTenants} activas · ${metrics.suspendedTenants} suspendida${metrics.suspendedTenants === 1 ? '' : 's'}`,
      icon: Building2,
      tone: 'text-[#0284C7] bg-sky-50 border-sky-200',
      badge: 'Retención 100%',
      badgeTone: 'bg-sky-100 text-sky-800',
    },
    {
      label: 'Ecosistema Licenciado',
      value: `${metrics.totalClusters} Clústeres`,
      note: `${metrics.totalDevelopments} desarrollos · ${metrics.totalUnits} viviendas totales`,
      icon: Layers,
      tone: 'text-violet-700 bg-violet-50 border-violet-200',
      badge: 'Capacidad activa',
      badgeTone: 'bg-violet-100 text-violet-800',
    },
    {
      label: 'Infraestructura & Operaciones',
      value: metrics.uptime,
      note: `${metrics.monthlyScans.toLocaleString('es-MX')} accesos QR validados`,
      icon: Activity,
      tone: 'text-amber-700 bg-amber-50 border-amber-200',
      badge: '0 Incidentes',
      badgeTone: 'bg-amber-100 text-amber-800',
    },
  ];

  return (
    <main className="min-h-screen bg-[#F8FAFC] pb-16 pt-4 text-slate-900">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        {/* Cabecera del Platform Owner */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0284C7]">
              QoreLiving · Platform Owner Console
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
              Consola Central de la Plataforma
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Gestión B2B: ingresos de suscripción SaaS, altas, bajas, suspensión de empresas (tenants) y monitoreo de la red residencial.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/superuser/desarrollos"
              className="inline-flex h-11 items-center gap-2 rounded-2xl border border-slate-200/90 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-[#0284C7] hover:text-[#0284C7]"
            >
              <Flag size={16} />
              Desarrollos y Clústeres
            </Link>
          </div>
        </div>

        {/* KPIs de Negocio SaaS */}
        <section className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Card
                key={card.label}
                className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`grid h-11 w-11 place-items-center rounded-2xl border ${card.tone}`}
                  >
                    <Icon size={20} />
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${card.badgeTone}`}
                  >
                    {card.badge}
                  </span>
                </div>

                <p className="mt-4 text-xs font-medium uppercase tracking-wider text-slate-500">
                  {card.label}
                </p>
                <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-slate-500">{card.note}</p>
              </Card>
            );
          })}
        </section>

        {/* Sección Principal: Gestión de Tenants (Altas, Bajas y Suspensión) */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                Empresas Administradoras y Constructoras (Tenants)
              </h2>
              <p className="text-xs text-slate-500">
                Controla el estado operativo de cada cliente. Suspende o reactiva licencias según el estatus de su suscripción.
              </p>
            </div>
          </div>

          <TenantManagementView initialTenants={tenants} />
        </section>

        {/* Panel de Infraestructura y Licenciamiento */}
        <section className="mt-10 grid gap-6 md:grid-cols-3">
          <Card className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-sky-50 text-[#0284C7]">
                <Server size={20} />
              </span>
              <div>
                <h3 className="font-bold text-slate-900">Infraestructura Cloud</h3>
                <p className="text-xs text-slate-500">Cluster PostgreSQL & Auth</p>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-600 leading-relaxed">
              Base de datos multi-tenant aislada lógicamente con políticas de aislamiento de datos y claves JWT de firma simétrica por clúster.
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Operando con 0 latencia crítica
            </div>
          </Card>

          <Card className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
                <CreditCard size={20} />
              </span>
              <div>
                <h3 className="font-bold text-slate-900">Facturación SaaS</h3>
                <p className="text-xs text-slate-500">Cobro por Privada & Viviendas</p>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-600 leading-relaxed">
              Esquema de licenciamiento automático mensual. En caso de impago por parte del tenant, se puede suspender el acceso a caseta y residentes con un clic.
            </p>
            <div className="mt-4 text-xs font-semibold text-slate-700">
              Próximo corte: 1ro de Noviembre 2026
            </div>
          </Card>

          <Card className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                <Globe2 size={20} />
              </span>
              <div>
                <h3 className="font-bold text-slate-900">Red Residencial Qore</h3>
                <p className="text-xs text-slate-500">Crecimiento Geográfico</p>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-600 leading-relaxed">
              Presencia en Estado de México, Yucatán, Nuevo León y Querétaro con soporte para garitas de seguridad, taquillas de paquetería y amenidades.
            </p>
            <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-violet-700">
              <Sparkles size={14} /> Red en expansión
            </div>
          </Card>
        </section>
      </div>
    </main>
  );
}
