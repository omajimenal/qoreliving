'use client';

import { useState, useTransition } from 'react';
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
  const [isPending, startTransition] = useTransition();
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  const currentCluster =
    clusters.find((c) => c.id === activeClusterId) || clusters[0];

  // SUPERUSER opera a nivel macro (Consola Global en AppShell) y no utiliza el selector de privadas
  if (role === 'SUPERUSER') {
    return null;
  }

  // Reglas de Negocio Estrictas para el Selector de Privada:
  // 1. Habitantes (RESIDENT_OWNER / RESIDENT_TENANT):
  //    NUNCA deben ver selector interactivo ni dropdown. Solo indicador estático solo-lectura sin chevron.
  // 2. Administradores (TENANT_ADMIN / LOCAL_ADMIN):
  //    - Si tienen 1 sola privada asignada (clusters <= 1): Mostrar únicamente indicador informativo fijo.
  //    - Si gestionan 2 o más privadas (clusters > 1): Selector interactivo funcional con DropdownMenu.
  // 3. Staff operativo (SECURITY_GUARD / CLUBHOUSE_STAFF):
  //    Indicador informativo fijo a su privada de trabajo asignada.
  const isAdministrative = role === 'TENANT_ADMIN' || role === 'LOCAL_ADMIN';
  const hasMultipleClusters = Boolean(clusters && clusters.length > 1);
  const canSwitch = isAdministrative && hasMultipleClusters;

  // Si el usuario es habitante, staff o administrador con 1 sola privada:
  // Renderizar indicador estático (solo lectura), sin chevron, sin hover interactivo ni menú desplegable.
  if (!canSwitch) {
    return (
      <div
        className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/70 dark:bg-slate-900/75 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-100 shadow-[0_4px_16px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] backdrop-blur-xl select-none"
        title={currentCluster?.name || 'Privada'}
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300 shrink-0">
          <Building2 size={13} />
        </span>
        <div className="flex flex-col text-left min-w-0 pr-1">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 leading-none">
            Privada
          </span>
          <span className="truncate max-w-[120px] sm:max-w-[160px] md:max-w-[210px] text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight mt-0.5">
            {currentCluster?.name || 'Privada Activa'}
          </span>
        </div>
      </div>
    );
  }

  // PRINCIPIO DE SEGURIDAD 3: Ruteo al Cambiar Cluster
  // Actualizar cookie / JWT y recargar la página para revalidar inmediatamente
  // todos los Server Components, el badge del sidebar y las KPI cards sin estado obsoleto
  const handleSelectCluster = (targetClusterId: string) => {
    if (targetClusterId === activeClusterId || isPending) return;

    setSwitchingId(targetClusterId);
    startTransition(async () => {
      try {
        const result = await switchActiveClusterAction(targetClusterId);
        if (result?.ok) {
          // Recarga completa para garantizar hidratación fresca y datos del nuevo clúster
          window.location.reload();
        } else {
          setSwitchingId(null);
        }
      } catch (err) {
        console.error('Error al alternar de clúster:', err);
        setSwitchingId(null);
      }
    });
  };

  const switchingCluster = clusters.find((c) => c.id === switchingId);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={isPending}
          className={cn(
            'group flex min-h-[44px] items-center gap-2 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900/75 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-100 shadow-[0_4px_16px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] backdrop-blur-xl transition-all',
            'hover:bg-white dark:hover:bg-slate-800/80 hover:border-slate-300 dark:hover:border-white/20 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500/20 active:scale-95 disabled:opacity-75 cursor-pointer'
          )}
          aria-label="Conmutar clúster o privada activa"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 transition-colors group-hover:bg-blue-100/80 dark:group-hover:bg-blue-500/30 shrink-0">
              {isPending ? (
                <Loader2 size={13} className="animate-spin text-blue-600 dark:text-blue-400" />
              ) : (
                <Building2 size={13} />
              )}
            </span>
            <div className="flex flex-col text-left min-w-0 pr-1">
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 leading-none">
                {isPending ? 'Cambiando...' : 'Privada activa'}
              </span>
              <span className="truncate max-w-[110px] sm:max-w-[160px] md:max-w-[210px] text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight mt-0.5">
                {isPending && switchingCluster
                  ? switchingCluster.name
                  : (currentCluster?.name || 'Seleccionar clúster')}
              </span>
            </div>
          </div>
          <ChevronDown
            size={14}
            className="text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-transform shrink-0"
          />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-64 p-1.5 rounded-2xl border border-slate-200/80 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100 shadow-xl backdrop-blur-xl"
      >
        <DropdownMenuLabel className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Privadas Asignadas
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="my-1 bg-slate-100 dark:bg-white/10" />

        <div className="max-h-64 overflow-y-auto space-y-0.5">
          {clusters.map((cluster) => {
            const isActive = cluster.id === activeClusterId;
            const isSwitchingThis = switchingId === cluster.id;
            return (
              <DropdownMenuItem
                key={cluster.id}
                disabled={isPending}
                onSelect={(e) => {
                  e.preventDefault();
                  handleSelectCluster(cluster.id);
                }}
                className={cn(
                  'flex items-center justify-between min-h-[44px] rounded-xl px-2.5 py-2 cursor-pointer transition-colors',
                  isActive
                    ? 'bg-blue-50/90 dark:bg-blue-500/20 font-bold text-blue-900 dark:text-blue-200'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/10'
                )}
              >
                <div className="flex flex-col min-w-0 pr-2">
                  <span className="truncate text-xs font-semibold leading-snug">
                    {cluster.name}
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal truncate">
                    {cluster.developmentName}
                  </span>
                </div>
                {isSwitchingThis ? (
                  <Loader2 size={14} className="animate-spin text-blue-600 dark:text-blue-400 shrink-0" />
                ) : isActive ? (
                  <Check size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                ) : null}
              </DropdownMenuItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

