'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Building2, ChevronDown, Check, Loader2 } from 'lucide-react';
import { switchActiveClusterAction } from '@/shared/lib/cluster-actions';
import type { AssignedCluster, SessionRole } from '@/shared/lib/cluster-context';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export function ClusterSwitcher({
  activeClusterId,
  clusters,
  role,
}: {
  activeClusterId: string;
  clusters: AssignedCluster[];
  role?: SessionRole;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const currentCluster =
    clusters.find((c) => c.id === activeClusterId) || clusters[0];

  // PRINCIPIO DE SEGURIDAD 2: Permisos del Selector de Clústeres
  // - SUPERUSER: Puede conmutar el contexto a cualquier privada de la plataforma.
  // - TENANT_ADMIN: Puede conmutar si su organización cuenta con más de un clúster.
  // - LOCAL_ADMIN, SECURITY_GUARD, CLUBHOUSE_STAFF, RESIDENT_OWNER: Contexto fijado a su privada asignada.
  const canSwitch =
    role === 'SUPERUSER' || (role === 'TENANT_ADMIN' && clusters.length > 1);

  // Si el usuario no tiene permisos de conmutación o solo tiene 1 cluster fijo,
  // mostrar únicamente la píldora informativa estática (sin dropdown interactivo).
  if (!canSwitch) {
    return (
      <div className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/70 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur-xl">
        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-slate-100 text-slate-500 shrink-0">
          <Building2 size={13} />
        </span>
        <div className="flex flex-col text-left min-w-0 pr-1">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 leading-none">
            Privada
          </span>
          <span className="truncate max-w-[120px] sm:max-w-[160px] md:max-w-[210px] text-xs font-bold text-slate-800 leading-tight mt-0.5">
            {currentCluster?.name || 'Privada Activa'}
          </span>
        </div>
      </div>
    );
  }

  // PRINCIPIO DE SEGURIDAD 3: Ruteo al Cambiar Cluster
  // NO hacer redirect('/admin') fijo. Actualizar cookie y refrescar la ruta actual con router.refresh().
  const handleSelectCluster = (targetClusterId: string) => {
    if (targetClusterId === activeClusterId) return;

    startTransition(async () => {
      try {
        await switchActiveClusterAction(targetClusterId);
        router.refresh();
      } catch (err) {
        console.error('Error al alternar de clúster:', err);
      }
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={isPending}
          className={cn(
            'group flex min-h-[44px] items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur-xl transition-all',
            'hover:bg-white hover:border-slate-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500/20 active:scale-95 disabled:opacity-60 cursor-pointer'
          )}
          aria-label="Conmutar clúster o privada activa"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition-colors group-hover:bg-blue-100/80 shrink-0">
              {isPending ? (
                <Loader2 size={13} className="animate-spin text-blue-600" />
              ) : (
                <Building2 size={13} />
              )}
            </span>
            <div className="flex flex-col text-left min-w-0 pr-1">
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 leading-none">
                Privada activa
              </span>
              <span className="truncate max-w-[110px] sm:max-w-[160px] md:max-w-[210px] text-xs font-bold text-slate-800 leading-tight mt-0.5">
                {currentCluster?.name || 'Seleccionar clúster'}
              </span>
            </div>
          </div>
          <ChevronDown
            size={14}
            className="text-slate-400 group-hover:text-slate-600 transition-transform shrink-0"
          />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-64 p-1.5 rounded-2xl border border-slate-200/80 bg-white/95 shadow-xl backdrop-blur-xl"
      >
        <DropdownMenuLabel className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {role === 'SUPERUSER' ? 'Todas las Privadas (Plataforma)' : 'Clústeres de tu Organización'}
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="my-1 bg-slate-100" />

        <div className="max-h-64 overflow-y-auto space-y-0.5">
          {clusters.map((cluster) => {
            const isActive = cluster.id === activeClusterId;
            return (
              <DropdownMenuItem
                key={cluster.id}
                onClick={() => handleSelectCluster(cluster.id)}
                className={cn(
                  'flex items-center justify-between min-h-[44px] rounded-xl px-2.5 py-2 cursor-pointer transition-colors',
                  isActive
                    ? 'bg-blue-50/90 font-bold text-blue-900'
                    : 'text-slate-700 hover:bg-slate-100/80'
                )}
              >
                <div className="flex flex-col min-w-0 pr-2">
                  <span className="truncate text-xs font-semibold leading-snug">
                    {cluster.name}
                  </span>
                  <span className="text-[10px] text-slate-400 font-normal truncate">
                    {cluster.developmentName}
                  </span>
                </div>
                {isActive && (
                  <Check size={14} className="text-blue-600 shrink-0" />
                )}
              </DropdownMenuItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

