import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { Building, Lock, Mail, Phone, Save, Settings, Shield, User } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { getClusterSettings, updateClusterSettings } from '@/modules/residents/actions';

export const dynamic = 'force-dynamic';

export default async function AdminConfiguracionPage() {
  const context = await requireFinanceAdminContext(true);
  if (context.role === 'SUPERUSER') {
    redirect('/cuenta');
  }
  const settings = await getClusterSettings(context.clusterId);

  async function saveSettings(formData: FormData) {
    'use server';
    const totalHouses = parseInt(String(formData.get('totalHousesInCluster') || '30'), 10) || 30;
    const maintenanceFee = String(formData.get('maintenanceFee') || '850.00');
    const dueDay = parseInt(String(formData.get('dueDay') || '10'), 10) || 10;
    const clusterName = String(formData.get('clusterName') || settings.clusterName);
    const developmentName = String(formData.get('developmentName') || 'Los Héroes Tecámac');
    const adminPhone = String(formData.get('adminPhone') || '');
    const guardPhone = String(formData.get('guardPhone') || '');
    const clusterId = String(formData.get('clusterId') || context.clusterId);

    await updateClusterSettings({
      clusterId,
      totalHousesInCluster: totalHouses,
      maintenanceFee,
      dueDay,
      clusterName,
      developmentName,
      adminPhone,
      guardPhone,
    });

    revalidatePath('/admin/configuracion');
    revalidatePath('/admin/residentes');
    revalidatePath('/admin');
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 pb-12">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">
          QoreLiving · Panel de Control · {settings.clusterName}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
          Configuración y Parámetros
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Ajusta la información de la privada activa ({settings.clusterName}), total de casas del fraccionamiento, cuotas y contactos.
        </p>
      </header>

      <form action={saveSettings} className="space-y-6">
        <input type="hidden" name="clusterId" value={context.clusterId} />
        {/* SECCIÓN 1: DATOS DE LA PRIVADA */}
        <Card className="rounded-3xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
                <Building size={20} />
              </span>
              <div>
                <CardTitle>Identidad y Capacidad del Fraccionamiento</CardTitle>
                <CardDescription>Parámetros globales visibles para la administración y residentes.</CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-600">
              Nombre de la privada / clúster
              <input
                required
                name="clusterName"
                defaultValue={settings.clusterName}
                className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>

            <label className="block text-xs font-medium text-slate-600">
              Desarrollo / Fraccionamiento
              <input
                required
                name="developmentName"
                defaultValue={settings.developmentName}
                className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>

            <label className="block text-xs font-medium text-slate-600">
              Total de casas / lotes del fraccionamiento *
              <input
                required
                type="number"
                min="1"
                max="5000"
                name="totalHousesInCluster"
                defaultValue={settings.totalHousesInCluster}
                className="mt-1 flex min-h-[44px] w-full rounded-xl border border-blue-200 bg-blue-50/40 px-3.5 text-sm font-bold text-slate-900 outline-none focus:border-blue-500"
              />
              <span className="mt-1 block text-[11px] text-slate-400">
                Número total de viviendas proyectadas en el residencial (habitadas o no)
              </span>
            </label>

            <label className="block text-xs font-medium text-slate-600">
              Cuota ordinaria mensual sugerida ($ MXN)
              <input
                required
                type="number"
                step="0.01"
                name="maintenanceFee"
                defaultValue={settings.maintenanceFee}
                className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500"
              />
              <span className="mt-1 block text-[11px] text-slate-400">
                Monto base para generación de cargos mensuales
              </span>
            </label>

            <label className="block text-xs font-medium text-slate-600">
              Día de vencimiento de cuota
              <input
                required
                type="number"
                min="1"
                max="28"
                name="dueDay"
                defaultValue={settings.dueDay}
                className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-blue-500"
              />
              <span className="mt-1 block text-[11px] text-slate-400">
                Día N de cada mes para aplicar estatus de morosidad
              </span>
            </label>
          </CardContent>
        </Card>

        {/* SECCIÓN 2: CONTACTO DE ADMINISTRACIÓN Y CASETA */}
        <Card className="rounded-3xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                <Phone size={20} />
              </span>
              <div>
                <CardTitle>Canales de Atención y Emergencias</CardTitle>
                <CardDescription>Números telefónicos que los residentes podrán consultar desde su app.</CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-600">
              Teléfono de Administración (WhatsApp)
              <input
                type="tel"
                name="adminPhone"
                defaultValue="55 8765 4321"
                placeholder="55 0000 0000"
                className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-blue-500"
              />
            </label>

            <label className="block text-xs font-medium text-slate-600">
              Teléfono directo de Caseta de Vigilancia
              <input
                type="tel"
                name="guardPhone"
                defaultValue="55 1122 3344"
                placeholder="55 0000 0000"
                className="mt-1 flex min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-blue-500"
              />
            </label>
          </CardContent>
        </Card>

        {/* SECCIÓN 3: PERFIL DE ADMINISTRADOR */}
        <Card className="rounded-3xl border-slate-200/80 bg-white shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-purple-50 text-purple-700">
                <User size={20} />
              </span>
              <div>
                <CardTitle>Perfil del Administrador</CardTitle>
                <CardDescription>Sesión y datos de la cuenta activa.</CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-slate-400">Nombre de la cuenta</p>
              <p className="mt-1 text-sm font-bold text-slate-900">{context.displayName}</p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-400">Correo de acceso</p>
              <p className="mt-1 text-sm font-semibold text-slate-800">{context.email}</p>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-400">Rol asignado</p>
              <Badge variant="outline" className="mt-1 border-blue-200 bg-blue-50 text-blue-700 font-semibold">
                {context.role}
              </Badge>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-400">Seguridad</p>
              <p className="mt-1 text-xs text-slate-500">Sesión cifrada con JWT HS256 y HttpOnly Cookie.</p>
            </div>
          </CardContent>
        </Card>

        {/* BOTÓN GUARDAR */}
        <div className="flex justify-end">
          <Button
            type="submit"
            className="min-h-[44px] gap-2 rounded-xl bg-blue-600 px-7 font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-500"
          >
            <Save size={16} /> Guardar Parámetros
          </Button>
        </div>
      </form>
    </main>
  );
}
