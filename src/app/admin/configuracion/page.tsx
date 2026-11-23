import { redirect } from 'next/navigation';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { getClusterSettings } from '@/modules/residents/actions';
import { ClusterSettingsTabs } from '@/modules/admin/components/cluster-settings-tabs';
import { saveClusterSettingsAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function AdminConfiguracionPage() {
  const context = await requireFinanceAdminContext(true);
  if (context.role === 'SUPERUSER') {
    redirect('/cuenta');
  }
  const settings = await getClusterSettings(context.clusterId);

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
      <ClusterSettingsTabs settings={settings} saveAction={saveClusterSettingsAction} />
    </main>
  );
}
