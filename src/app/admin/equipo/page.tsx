import { redirect } from 'next/navigation';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { getClusterOperationalTeam } from '@/modules/admin/team-actions';
import { TeamManagementClient } from './team-management-client';

export const dynamic = 'force-dynamic';

export default async function AdminEquipoPage() {
  const context = await getCurrentClusterContext('protected');

  if (!['LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) {
    redirect('/login?error=forbidden');
  }

  const team = await getClusterOperationalTeam(context.clusterId);
  const clusterName = context.assignedClusters?.find((c) => c.id === context.clusterId)?.name || 'Privada';

  return (
    <main className="mx-auto max-w-6xl space-y-6 pb-20">
      {/* ENCABEZADO */}
      <header className="liquid-glass-elevated rounded-[2.25rem] p-6 sm:p-7 shadow-sm">
        <span className="liquid-pill px-3 py-1 text-[11px] font-bold text-blue-800 dark:text-blue-300 bg-blue-500/15 dark:bg-blue-500/20 border-blue-500/30">
          QoreLiving · Personal Operativo · {clusterName}
        </span>
        <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          Guardias de Caseta y Staff de Amenidades
        </h1>
        <p className="mt-1 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
          Gestiona el equipo operativo asignado a esta privada: altas, suspensión de accesos y restablecimiento de contraseñas temporales.
        </p>
      </header>

      {/* CLIENTE INTERACTIVO */}
      <TeamManagementClient
        initialMembers={team}
        clusterName={clusterName}
        currentUserRole={context.role}
      />
    </main>
  );
}
