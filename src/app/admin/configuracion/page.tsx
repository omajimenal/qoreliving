import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { getClusterSettings, updateClusterSettings } from '@/modules/residents/actions';
import { ClusterSettingsTabs } from '@/modules/admin/components/cluster-settings-tabs';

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
    <main className="mx-auto max-w-6xl space-y-8 pb-20">
      {/* =========================================================================
          ENCABEZADO EJECUTIVO
         ========================================================================= */}
      <header className="liquid-glass-elevated rounded-[2.25rem] p-6 sm:p-7 shadow-sm">
        <span className="liquid-pill px-3 py-1 text-[11px] font-bold text-blue-800 dark:text-blue-300 bg-blue-500/15 dark:bg-blue-500/20 border-blue-500/30">
          QoreLiving · Panel de Control · {settings.clusterName}
        </span>
        <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          Configuración y Parámetros
        </h1>
        <p className="mt-1 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
          Ajusta la información de la privada activa ({settings.clusterName}), total de casas del fraccionamiento, cuotas y contactos.
        </p>
      </header>

      {/* FORMULARIO CON PESTAÑAS Y VISTA PREVIA EN VIVO */}
      <ClusterSettingsTabs settings={settings} saveAction={saveSettings} />
    </main>
  );
}
