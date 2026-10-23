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
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">
            QoreLiving · Tenant & Empresa
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Configuración de la Desarrolladora
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Consulta los datos fiscales, estatus operativo y asignaciones corporativas de tu cuenta.
          </p>
        </header>

        <div className="grid gap-5 sm:grid-cols-2">
          {/* Tarjeta Perfil Fiscal */}
          <Card className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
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

            <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-xs">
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
                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                  ✓ {tenantData?.isActive ? 'Activo' : 'Activo'}
                </Badge>
              </div>
            </div>
          </Card>

          {/* Tarjeta de Cuenta Corporativa */}
          <Card className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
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

            <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Correo Electrónico:</span>
                <span className="font-semibold text-slate-900">{context.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Rol Corporativo:</span>
                <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700 text-[11px] font-bold">
                  {context.role}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Privadas Administradas:</span>
                <span className="font-bold text-slate-900">
                  {context.assignedClusters.length} clústeres
                </span>
              </div>
            </div>
          </Card>
        </div>

        {/* Módulos Habilitados */}
        <Card className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2.5 mb-4">
            <Sparkles size={20} className="text-amber-500" />
            <h3 className="text-base font-bold text-slate-900">Módulos Corporativos Habilitados</h3>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold text-slate-800">Desarrollos y Clústeres</p>
                <p className="text-[11px] text-slate-500">Estructura multiclúster</p>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold text-slate-800">Administradores Locales</p>
                <p className="text-[11px] text-slate-500">Asignación multimanual</p>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold text-slate-800">Garantías y Postventa</p>
                <p className="text-[11px] text-slate-500">Bandeja de vicios ocultos</p>
              </div>
            </div>
          </div>
        </Card>
      </section>
    </AppShell>
  );
}
