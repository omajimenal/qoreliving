import Link from 'next/link';
import { ChevronDown, LogOut, Settings } from 'lucide-react';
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
  SUPERUSER: { bg: 'bg-violet-600', text: 'text-violet-100', badge: 'border-violet-200 bg-violet-50 text-violet-700' },
  TENANT_ADMIN: { bg: 'bg-amber-600', text: 'text-amber-100', badge: 'border-amber-200 bg-amber-50 text-amber-700' },
  LOCAL_ADMIN: { bg: 'bg-blue-600', text: 'text-blue-100', badge: 'border-blue-200 bg-blue-50 text-blue-700' },
  RESIDENT_OWNER: { bg: 'bg-emerald-600', text: 'text-emerald-100', badge: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  RESIDENT_TENANT: { bg: 'bg-emerald-600', text: 'text-emerald-100', badge: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  SECURITY_GUARD: { bg: 'bg-orange-600', text: 'text-orange-100', badge: 'border-orange-200 bg-orange-50 text-orange-700' },
  CLUBHOUSE_STAFF: { bg: 'bg-purple-600', text: 'text-purple-100', badge: 'border-purple-200 bg-purple-50 text-purple-700' },
};

export function UserAccountMenu({ context }: { context: ClusterContext }) {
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
          className="flex min-h-[44px] items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white/80 px-2.5 py-1.5 shadow-[0_4px_16px_rgba(15,23,42,0.04)] backdrop-blur-xl transition hover:border-blue-300 hover:bg-white"
        >
          <span
            className={`grid h-8 w-8 place-items-center rounded-xl text-xs font-bold text-white shadow-sm ${color.bg}`}
          >
            {initials}
          </span>
          <div className="hidden text-left sm:block">
            <p className="max-w-[130px] truncate text-xs font-bold text-slate-900 leading-tight">
              {context.displayName}
            </p>
            <p className="text-[10px] text-slate-500 capitalize leading-tight">
              {context.role.toLowerCase().replace('_', ' ')}
            </p>
          </div>
          <ChevronDown size={14} className="text-slate-400" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-72 p-2">
        {/* HEADER DE CUENTA */}
        <div className="rounded-xl bg-slate-50 p-3 mb-1 border border-slate-100">
          <div className="flex items-center gap-3">
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-bold text-white ${color.bg}`}
            >
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-slate-900">{context.displayName}</p>
              <p className="truncate text-xs text-slate-500">{context.email}</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/60 pt-2">
            <Badge variant="outline" className={`text-[10px] font-semibold ${color.badge}`}>
              {context.role}
            </Badge>
            <span className="truncate text-[10px] text-slate-400 font-medium">{scopeLabel}</span>
          </div>
        </div>

        <DropdownMenuGroup>
          {/* MI CUENTA Y SEGURIDAD (UNIVERSAL) */}
          <DropdownMenuItem asChild>
            <Link href="/cuenta" className="gap-2.5 cursor-pointer">
              <Settings size={16} className="text-slate-500" />
              <span>Mi Cuenta y Seguridad</span>
            </Link>
          </DropdownMenuItem>

          {/* ACCESOS ROL-ESPECÍFICOS */}
          {context.role === 'LOCAL_ADMIN' && (
            <DropdownMenuItem asChild>
              <Link href="/admin/configuracion" className="gap-2.5 cursor-pointer text-blue-700">
                <Settings size={16} className="text-blue-500" />
                <span>Parámetros del Fraccionamiento</span>
              </Link>
            </DropdownMenuItem>
          )}

          {context.role === 'SUPERUSER' && (
            <DropdownMenuItem asChild>
              <Link href="/superuser/metricas" className="gap-2.5 cursor-pointer text-violet-700">
                <Settings size={16} className="text-violet-500" />
                <span>Consola de Plataforma</span>
              </Link>
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>


        <DropdownMenuSeparator />

        {/* LOGOUT */}
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-rose-600 outline-none transition-colors hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut size={16} />
            <span>Cerrar sesión</span>
          </button>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
