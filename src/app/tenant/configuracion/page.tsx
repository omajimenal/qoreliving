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
          <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-500/10">
            Tenant & Empresa
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Configuración de la Desarrolladora
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Consulta los datos fiscales, estatus operativo y asignaciones corporativas de tu cuenta.
          </p>
        </header>

        <div className="grid gap-5 sm:grid-cols-2">
          {/* Tarjeta Perfil Fiscal */}
          <div className="rounded-[2.25rem] liquid-glass-elevated p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600">
                <Building2 size={22} />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Razón Social & RFC
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {tenantData?.legalName || 'SADASI Inmobiliaria S.A. de C.V.'}
                </h3>
              </div>
            </div>

            <div className="mt-5 space-y-3 border-t border-slate-200/60 pt-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Nombre Comercial:</span>
                <span className="font-semibold text-slate-900">
                  {tenantData?.tradeName || 'Grupo SADASI'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">RFC / Identificador:</span>
                <span className="font-mono font-semibold text-slate-900">
                  {tenantData?.taxId || 'SAD850101XYZ'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Estatus Operativo:</span>
                <span className="liquid-pill px-2.5 py-0.5 border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 text-[11px] font-bold">
                  ✓ {tenantData?.isActive ? 'Activo' : 'Activo'}
                </span>
              </div>
            </div>
          </div>

          {/* Tarjeta de Cuenta Corporativa */}
          <div className="rounded-[2.25rem] liquid-glass-elevated p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
                <UserCheck size={22} />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Administrador en Sesión
                </p>
                <h3 className="text-base font-bold text-slate-900">
                  {context.displayName}
                </h3>
              </div>
            </div>

            <div className="mt-5 space-y-3 border-t border-slate-200/60 pt-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Correo Electrónico:</span>
                <span className="font-semibold text-slate-900">{context.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Rol Corporativo:</span>
                <span className="liquid-pill px-2.5 py-0.5 border border-blue-500/20 bg-blue-500/10 text-blue-700 text-[11px] font-bold">
                  {context.role}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Privadas Administradas:</span>
                <span className="font-bold text-slate-900">
                  {context.assignedClusters.length} clústeres
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Módulos Habilitados */}
        <div className="rounded-[2.25rem] liquid-glass p-6 sm:p-7 shadow-sm">
          <div className="flex items-center gap-2.5 mb-4">
            <Sparkles size={20} className="text-amber-500" />
            <h3 className="text-base font-bold text-slate-900">Módulos Corporativos Habilitados</h3>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-2xl liquid-glass-subtle p-3.5 flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold text-slate-800">Desarrollos y Clústeres</p>
                <p className="text-[11px] text-slate-500">Estructura multiclúster</p>
              </div>
            </div>
            <div className="rounded-2xl liquid-glass-subtle p-3.5 flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold text-slate-800">Administradores Locales</p>
                <p className="text-[11px] text-slate-500">Asignación multimanual</p>
              </div>
            </div>
            <div className="rounded-2xl liquid-glass-subtle p-3.5 flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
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
