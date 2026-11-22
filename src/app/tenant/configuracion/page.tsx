import { redirect } from 'next/navigation';
import { Building2, CheckCircle2, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { eq } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { tenants } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { AppShell } from '@/shared/components/AppShell';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const dynamic = 'force-dynamic';

export default async function TenantConfiguracionPage() {
  const context = await getCurrentClusterContext('protected');
  if (!['TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) {
    redirect('/login?error=forbidden');
  }

  let tenantData = null;
  try {
    const [t] = await db.select().from(tenants).where(eq(tenants.id, context.tenantId)).limit(1);
    tenantData = t;
  } catch (err) {
    console.warn('Advertencia DB al consultar configuración de tenant:', err);
  }

  return (
    <AppShell context={context}>
      <section className="mx-auto max-w-4xl space-y-6 pb-16">
        <header className="liquid-glass-elevated rounded-[2.25rem] p-6">
          <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 bg-blue-500/10 dark:bg-blue-500/20">
            Tenant & Empresa
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Configuración de la Desarrolladora
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Consulta los datos fiscales, estatus operativo y asignaciones corporativas de tu cuenta.
          </p>
        </header>

        <div className="grid gap-5 sm:grid-cols-2">
          {/* Tarjeta Perfil Fiscal */}
          <div className="rounded-[2.25rem] liquid-glass-elevated p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <Building2 size={22} />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Razón Social & RFC
                </p>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {tenantData?.legalName || 'SADASI Inmobiliaria S.A. de C.V.'}
                </h3>
              </div>
            </div>

            <div className="mt-5 space-y-3 border-t border-slate-200/60 dark:border-white/10 pt-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Nombre Comercial:</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {tenantData?.tradeName || 'Grupo SADASI'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">RFC / Identificador:</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                  {tenantData?.taxId || 'SAD850101XYZ'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 dark:text-slate-400">Estatus Operativo:</span>
                <span className="liquid-pill px-2.5 py-0.5 border border-emerald-500/20 dark:border-emerald-500/30 bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                  ✓ {tenantData?.isActive ? 'Activo' : 'Activo'}
                </span>
              </div>
            </div>
          </div>

          {/* Tarjeta de Cuenta Corporativa */}
          <div className="rounded-[2.25rem] liquid-glass-elevated p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <UserCheck size={22} />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Administrador en Sesión
                </p>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {context.displayName}
                </h3>
              </div>
            </div>

            <div className="mt-5 space-y-3 border-t border-slate-200/60 dark:border-white/10 pt-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Correo Electrónico:</span>
                <span className="font-semibold text-slate-900 dark:text-white">{context.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Rol Corporativo:</span>
                <span className="liquid-pill px-2.5 py-0.5 border border-blue-500/20 dark:border-blue-500/30 bg-blue-500/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 text-[11px] font-bold">
                  {context.role}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Privadas Administradas:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {context.assignedClusters.length} clústeres
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Módulos Habilitados */}
        <div className="rounded-[2.25rem] liquid-glass p-6 sm:p-7 shadow-sm">
          <div className="flex items-center gap-2.5 mb-4">
            <Sparkles size={20} className="text-amber-500 dark:text-amber-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Módulos Corporativos Habilitados</h3>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-2xl liquid-glass-subtle p-3.5 flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-200">Desarrollos y Clústeres</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Estructura multiclúster</p>
              </div>
            </div>
            <div className="rounded-2xl liquid-glass-subtle p-3.5 flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-200">Administradores Locales</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Asignación multimanual</p>
              </div>
            </div>
            <div className="rounded-2xl liquid-glass-subtle p-3.5 flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <p className="font-bold text-slate-800">Garantías y Postventa</p>
                <p className="text-[11px] text-slate-500">Bandeja de vicios ocultos</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
