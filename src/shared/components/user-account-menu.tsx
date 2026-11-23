'use client';

import { useTransition } from 'react';
import Link from 'next/link';
import { ChevronDown, Loader2, LogOut, Settings } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { logoutAction } from '@/modules/auth/actions';
import type { ClusterContext, SessionRole } from '@/shared/lib/cluster-context';

function getInitials(name: string): string {
  if (!name) return 'QL';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const roleColors: Record<SessionRole, { bg: string; text: string; badge: string }> = {
  SUPERUSER: { bg: 'bg-violet-600', text: 'text-violet-100', badge: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-950/40 dark:text-violet-300' },
  TENANT_ADMIN: { bg: 'bg-amber-600', text: 'text-amber-100', badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-300' },
  LOCAL_ADMIN: { bg: 'bg-blue-600', text: 'text-blue-100', badge: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-950/40 dark:text-blue-300' },
  RESIDENT_OWNER: { bg: 'bg-emerald-600', text: 'text-emerald-100', badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300' },
  RESIDENT_TENANT: { bg: 'bg-emerald-600', text: 'text-emerald-100', badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300' },
  SECURITY_GUARD: { bg: 'bg-orange-600', text: 'text-orange-100', badge: 'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/30 dark:bg-orange-950/40 dark:text-orange-300' },
  CLUBHOUSE_STAFF: { bg: 'bg-purple-600', text: 'text-purple-100', badge: 'border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-500/30 dark:bg-purple-950/40 dark:text-purple-300' },
};

export function UserAccountMenu({ context }: { context: ClusterContext }) {
  const [isPending, startTransition] = useTransition();
  const initials = getInitials(context.displayName);
  const color = roleColors[context.role] ?? roleColors.LOCAL_ADMIN;

  const activeCluster = context.assignedClusters.find((c) => c.id === context.clusterId);
  const scopeLabel =
    context.role === 'SUPERUSER'
      ? (activeCluster?.name ? `Global · ${activeCluster.name}` : 'Plataforma Global')
      : context.role === 'TENANT_ADMIN'
      ? (activeCluster?.name || 'Desarrollador Inmobiliario')
      : (activeCluster?.name ?? context.clusterName ?? 'Senderos Mz 18');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Menú de cuenta de usuario"
          className="flex min-h-[44px] items-center gap-2.5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 px-2.5 py-1.5 shadow-[0_4px_16px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] backdrop-blur-xl transition hover:border-blue-300 dark:hover:border-white/20 hover:bg-white dark:hover:bg-slate-800/90"
        >
          <span
            className={`grid h-8 w-8 place-items-center rounded-xl text-xs font-bold text-white shadow-sm ${color.bg}`}
          >
            {initials}
          </span>
          <div className="hidden text-left sm:block">
            <p className="max-w-[130px] truncate text-xs font-bold text-slate-900 dark:text-white leading-tight">
              {context.displayName}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 capitalize leading-tight">
              {context.role.toLowerCase().replace('_', ' ')}
            </p>
          </div>
          <ChevronDown size={14} className="text-slate-400 dark:text-slate-500" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-72 p-2 dark:bg-slate-900/95 dark:border-white/10 dark:text-slate-100">
        {/* HEADER DE CUENTA */}
        <div className="rounded-xl bg-slate-50 dark:bg-white/[0.04] p-3 mb-1 border border-slate-100 dark:border-white/10">
          <div className="flex items-center gap-3">
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-bold text-white ${color.bg}`}
            >
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{context.displayName}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{context.email}</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/60 dark:border-white/10 pt-2">
            <Badge variant="outline" className={`text-[10px] font-semibold ${color.badge}`}>
              {context.role}
            </Badge>
            <span className="truncate text-[10px] text-slate-400 dark:text-slate-500 font-medium">{scopeLabel}</span>
          </div>
        </div>

        <DropdownMenuGroup>
          {/* MI CUENTA Y SEGURIDAD (UNIVERSAL) */}
          <DropdownMenuItem asChild>
            <Link href="/cuenta" className="gap-2.5 cursor-pointer dark:hover:bg-white/10 dark:focus:bg-white/10">
              <Settings size={16} className="text-slate-500 dark:text-slate-400" />
              <span className="dark:text-slate-200">Mi Cuenta y Apariencia</span>
            </Link>
          </DropdownMenuItem>

          {/* ACCESOS ROL-ESPECÍFICOS */}
          {context.role === 'LOCAL_ADMIN' && (
            <DropdownMenuItem asChild>
              <Link href="/admin/configuracion" className="gap-2.5 cursor-pointer dark:hover:bg-white/10 dark:focus:bg-white/10">
                <Settings size={16} className="text-slate-500 dark:text-slate-400" />
                <span className="dark:text-slate-200">Parámetros del Clúster</span>
              </Link>
            </DropdownMenuItem>
          )}

          {context.role === 'TENANT_ADMIN' && (
            <DropdownMenuItem asChild>
              <Link href="/tenant/configuracion" className="gap-2.5 cursor-pointer dark:hover:bg-white/10 dark:focus:bg-white/10">
                <Settings size={16} className="text-slate-500 dark:text-slate-400" />
                <span className="dark:text-slate-200">Configuración Tenant</span>
              </Link>
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>

        <DropdownMenuSeparator className="my-1 border-slate-100 dark:border-white/10" />

        {/* CERRAR SESIÓN */}
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault();
            startTransition(async () => {
              await logoutAction();
            });
          }}
          disabled={isPending}
          className="flex w-full items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 size={16} className="animate-spin text-rose-600 dark:text-rose-400" />
          ) : (
            <LogOut size={16} />
          )}
          <span>{isPending ? 'Cerrando sesión...' : 'Cerrar Sesión'}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
