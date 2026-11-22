import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { Building, Lock, Mail, Phone, Receipt, Save, Settings, Shield, User } from 'lucide-react';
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
    const graceDays = Math.max(0, parseInt(String(formData.get('graceDays') || '0'), 10) || 0);
    const clusterName = String(formData.get('clusterName') || settings.clusterName);
    const developmentName = String(formData.get('developmentName') || 'Los Héroes Tecámac');
    const adminPhone = String(formData.get('adminPhone') || '');
    const guardPhone = String(formData.get('guardPhone') || '');
    const clusterId = String(formData.get('clusterId') || context.clusterId);
    const issuerName = String(formData.get('issuerName') || settings.issuerName || '');
    const managerName = String(formData.get('managerName') || settings.managerName || '');
    const contactEmail = String(formData.get('contactEmail') || settings.contactEmail || '');
    const contactPhone = String(formData.get('contactPhone') || settings.contactPhone || '');
    const address = String(formData.get('address') || settings.address || '');
    const receiptPrefix = String(formData.get('receiptPrefix') || settings.receiptPrefix || 'REC-S18-');

    await updateClusterSettings({
      clusterId,
      totalHousesInCluster: totalHouses,
      maintenanceFee,
      dueDay,
      graceDays,
      clusterName,
      developmentName,
      adminPhone,
      guardPhone,
      issuerName,
      managerName,
      contactEmail,
      contactPhone,
      address,
      receiptPrefix,
    });

    revalidatePath('/admin/configuracion');
    revalidatePath('/admin/residentes');
    revalidatePath('/admin/finanzas');
    revalidatePath('/admin');
    revalidatePath('/residente/finanzas');
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 pb-20">
      {/* =========================================================================
          ENCABEZADO EJECUTIVO
         ========================================================================= */}
      <header className="liquid-glass-elevated rounded-[2.25rem] p-6 sm:p-7 shadow-sm">
        <span className="liquid-pill px-3 py-1 text-[11px] font-bold text-blue-800 bg-blue-500/15 border-blue-500/30">
          QoreLiving · Panel de Control · {settings.clusterName}
        </span>
        <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
          Configuración y Parámetros
        </h1>
        <p className="mt-1 text-xs sm:text-sm font-medium text-slate-500">
          Ajusta la información de la privada activa ({settings.clusterName}), total de casas del fraccionamiento, cuotas y contactos.
        </p>
      </header>

      <form action={saveSettings} className="space-y-6">
        <input type="hidden" name="clusterId" value={context.clusterId} />

        {/* SECCIÓN 1: IDENTIDAD Y CAPACIDAD */}
        <div className="liquid-glass rounded-[2.25rem] p-6 md:p-8 shadow-sm border border-white/70 space-y-5">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-200/50">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-blue-500/15 text-blue-700 border border-blue-500/25 shadow-2xs">
              <Building size={20} />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-900">Identidad y Capacidad del Fraccionamiento</h2>
              <p className="text-xs font-medium text-slate-500">Parámetros globales visibles para la administración y residentes.</p>
            </div>
          </div>

          <div className="grid gap-4.5 sm:grid-cols-2">
            <label className="block text-xs font-extrabold text-slate-700">
              Nombre de la privada / clúster *
              <input
                required
                name="clusterName"
                defaultValue={settings.clusterName}
                className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 shadow-2xs"
              />
            </label>

            <label className="block text-xs font-extrabold text-slate-700">
              Desarrollo / Fraccionamiento *
              <input
                required
                name="developmentName"
                defaultValue={settings.developmentName}
                className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 shadow-2xs"
              />
            </label>

            <label className="block text-xs font-extrabold text-slate-700">
              Total de casas / lotes del fraccionamiento *
              <input
                required
                type="number"
                min="1"
                max="5000"
                name="totalHousesInCluster"
                defaultValue={settings.totalHousesInCluster}
                className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-black text-slate-900 shadow-2xs"
              />
              <span className="mt-1 block text-[11px] font-medium text-slate-400">
                Número total de viviendas proyectadas en el residencial (habitadas o no)
              </span>
            </label>

            <label className="block text-xs font-extrabold text-slate-700">
              Cuota ordinaria mensual sugerida ($ MXN) *
              <input
                required
                type="number"
                step="0.01"
                name="maintenanceFee"
                defaultValue={settings.maintenanceFee}
                className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-black text-slate-900 shadow-2xs"
              />
              <span className="mt-1 block text-[11px] font-medium text-slate-400">
                Monto base para generación de cargos mensuales
              </span>
            </label>

            <label className="block text-xs font-extrabold text-slate-700">
              Día de vencimiento de cuota *
              <input
                required
                type="number"
                min="1"
                max="28"
                name="dueDay"
                defaultValue={settings.dueDay}
                className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-bold text-slate-900 shadow-2xs"
              />
              <span className="mt-1 block text-[11px] font-medium text-slate-400">
                Día límite mensual de pago ordinario (1 al 28)
              </span>
            </label>

            <label className="block text-xs font-extrabold text-slate-700">
              Días de gracia antes de morosidad
              <input
                type="number"
                min="0"
                max="30"
                name="graceDays"
                defaultValue={settings.graceDays ?? 0}
                className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-bold text-slate-900 shadow-2xs"
              />
              <span className="mt-1 block text-[11px] font-medium text-slate-400">
                Días adicionales tras el vencimiento antes de restringir acceso QR (0 = al día siguiente)
              </span>
            </label>
          </div>
        </div>

        {/* SECCIÓN 2: CONTACTO DE ADMINISTRACIÓN Y CASETA */}
        <div className="liquid-glass rounded-[2.25rem] p-6 md:p-8 shadow-sm border border-white/70 space-y-5">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-200/50">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-700 border border-emerald-500/25 shadow-2xs">
              <Phone size={20} />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-900">Canales de Atención y Emergencias</h2>
              <p className="text-xs font-medium text-slate-500">Números telefónicos que los residentes podrán consultar desde su app.</p>
            </div>
          </div>

          <div className="grid gap-4.5 sm:grid-cols-2">
            <label className="block text-xs font-extrabold text-slate-700">
              Teléfono de Administración (WhatsApp)
              <input
                type="tel"
                name="adminPhone"
                defaultValue={settings.adminPhone || '55 8765 4321'}
                placeholder="55 0000 0000"
                className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 shadow-2xs"
              />
            </label>

            <label className="block text-xs font-extrabold text-slate-700">
              Teléfono directo de Caseta de Vigilancia
              <input
                type="tel"
                name="guardPhone"
                defaultValue={settings.guardPhone || '55 1122 3344'}
                placeholder="55 0000 0000"
                className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 shadow-2xs"
              />
            </label>
          </div>
        </div>

        {/* SECCIÓN 3: DATOS DEL EMISOR DE RECIBOS Y COMPROBANTES */}
        <div className="liquid-glass rounded-[2.25rem] p-6 md:p-8 shadow-sm border border-white/70 space-y-5">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-200/50">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-amber-500/15 text-amber-700 border border-amber-500/25 shadow-2xs">
              <Receipt size={20} />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-900">Datos del Emisor de Recibos y Comprobantes</h2>
              <p className="text-xs font-medium text-slate-500">
                Identidad fiscal, responsable, serie correlativa y datos de contacto impresos en cada recibo oficial de residentes.
              </p>
            </div>
          </div>

          <div className="grid gap-4.5 sm:grid-cols-2">
            <label className="block text-xs font-extrabold text-slate-700 sm:col-span-2">
              Razón Social / Asociación o Administración Emisora *
              <input
                required
                name="issuerName"
                defaultValue={settings.issuerName || `Administración ${settings.clusterName}`}
                placeholder="Ej. Administración Condominal Senderos Mz 18 Lt 1"
                className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-bold text-slate-900 shadow-2xs"
              />
              <span className="mt-1 block text-[11px] font-medium text-slate-400">
                Aparecerá en el encabezado formal de cada recibo de pago emitido.
              </span>
            </label>

            <label className="block text-xs font-extrabold text-slate-700">
              Administrador / Responsable de Emisión
              <input
                name="managerName"
                defaultValue={settings.managerName || 'Administración Local'}
                placeholder="Ej. Lic. Roberto González"
                className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 shadow-2xs"
              />
            </label>

            <label className="block text-xs font-extrabold text-slate-700">
              Prefijo / Serie del Recibo *
              <input
                required
                name="receiptPrefix"
                defaultValue={settings.receiptPrefix || 'REC-S18-'}
                placeholder="Ej. REC-S18-"
                className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-mono font-black text-blue-900 shadow-2xs"
              />
              <span className="mt-1 block text-[11px] font-medium text-slate-400">
                Formato resultante: {'{Prefijo}'}{new Date().getUTCFullYear()}-000001
              </span>
            </label>

            <label className="block text-xs font-extrabold text-slate-700">
              Correo Electrónico Oficial de Cobranza
              <input
                type="email"
                name="contactEmail"
                defaultValue={settings.contactEmail || 'administracion@senderos18.com'}
                placeholder="correo@ejemplo.com"
                className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 shadow-2xs"
              />
            </label>

            <label className="block text-xs font-extrabold text-slate-700">
              Teléfono Oficial de Cobranza
              <input
                type="tel"
                name="contactPhone"
                defaultValue={settings.contactPhone || '55 8765 4321'}
                placeholder="55 0000 0000"
                className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 shadow-2xs"
              />
            </label>

            <label className="block text-xs font-extrabold text-slate-700 sm:col-span-2">
              Dirección / Ubicación del Fraccionamiento
              <input
                name="address"
                defaultValue={settings.address || `${settings.developmentName}, Estado de México`}
                placeholder="Calle, Número, Colonia, Municipio, Estado"
                className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 shadow-2xs"
              />
            </label>
          </div>
        </div>

        {/* SECCIÓN 4: PERFIL DE ADMINISTRADOR */}
        <div className="liquid-glass rounded-[2.25rem] p-6 md:p-8 shadow-sm border border-white/70 space-y-5">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-200/50">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-purple-500/15 text-purple-700 border border-purple-500/25 shadow-2xs">
              <User size={20} />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-900">Perfil del Administrador</h2>
              <p className="text-xs font-medium text-slate-500">Sesión y datos de la cuenta activa.</p>
            </div>
          </div>

          <div className="grid gap-4.5 sm:grid-cols-2">
            <div className="liquid-glass-subtle rounded-2xl p-4 border border-white/60">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Nombre de la cuenta</p>
              <p className="mt-1 text-sm font-black text-slate-900">{context.displayName}</p>
            </div>

            <div className="liquid-glass-subtle rounded-2xl p-4 border border-white/60">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Correo de acceso</p>
              <p className="mt-1 text-sm font-bold text-slate-800">{context.email}</p>
            </div>

            <div className="liquid-glass-subtle rounded-2xl p-4 border border-white/60">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Rol asignado</p>
              <span className="liquid-pill mt-1.5 inline-block px-3 py-1 border-blue-500/30 bg-blue-500/15 text-blue-800 text-xs font-black">
                {context.role}
              </span>
            </div>

            <div className="liquid-glass-subtle rounded-2xl p-4 border border-white/60">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Seguridad</p>
              <p className="mt-1 text-xs text-slate-600 font-medium">Sesión cifrada con JWT HS256 y HttpOnly Cookie.</p>
            </div>
          </div>
        </div>

        {/* BOTÓN GUARDAR */}
        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            className="min-h-[48px] gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-8 font-black text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 active:scale-95 transition-all"
          >
            <Save size={17} /> Guardar Parámetros
          </Button>
        </div>
      </form>
    </main>
  );
}
