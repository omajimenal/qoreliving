'use client';

import { ArrowLeft, BarChart3, Building2, CalendarDays, ChevronRight, Flag, Globe, Home, LayoutDashboard, LogOut, Megaphone, Menu, Package, QrCode, Settings2, ShieldCheck, Sparkles, Ticket, Users, Wallet } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { logoutAction } from '@/modules/auth/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { UserAccountMenu } from '@/shared/components/user-account-menu';
import { NotificationsPopover } from '@/shared/components/notifications/notifications-popover';
import { ClusterSwitcher } from '@/shared/components/cluster-switcher';
import { PwaInstallPrompt } from '@/shared/components/pwa-install-prompt';
import { hasCapability, type Capability } from '@/shared/lib/authorization';
import type { ClusterContext, SessionRole } from '@/shared/lib/cluster-context';

type NavItem = { href: string; label: string; icon: typeof Home };

const roleConfig: Record<SessionRole, { home: string; label: string; items: NavItem[] }> = {
  SUPERUSER: { home: '/superuser/metricas', label: 'Platform Owner', items: [{ href: '/superuser/metricas', label: 'Consola Plataforma', icon: BarChart3 }, { href: '/superuser/tenants', label: 'Tenants / Empresas', icon: Building2 }, { href: '/superuser/desarrollos', label: 'Desarrollos y Clústeres', icon: Flag }, { href: '/tenant/administradores', label: 'Administradores', icon: Users }] },
  TENANT_ADMIN: {
    home: '/tenant',
    label: 'Tenant Admin',
    items: [
      { href: '/tenant', label: 'Inicio', icon: LayoutDashboard },
      { href: '/tenant/clusters', label: 'Desarrollos y Clústeres', icon: Flag },
      { href: '/tenant/administradores', label: 'Administradores', icon: Users },
      { href: '/tenant/garantias', label: 'Garantías y Postventa', icon: ShieldCheck },
      { href: '/tenant/configuracion', label: 'Configuración', icon: Settings2 },
    ],
  },
  LOCAL_ADMIN: {
    home: '/admin',
    label: 'Administrador Local',
    items: [
      { href: '/admin', label: 'Inicio', icon: LayoutDashboard },
      { href: '/admin/residentes', label: 'Residentes', icon: Users },
      { href: '/admin/comunicados', label: 'Comunicados', icon: Megaphone },
      { href: '/admin/amenidades', label: 'Amenidades', icon: Sparkles },
      { href: '/admin/finanzas/conciliaciones', label: 'Conciliación IA', icon: Wallet },
      { href: '/admin/incidencias', label: 'Incidencias', icon: Ticket },
    ],
  },
  RESIDENT_OWNER: { home: '/residente', label: 'Residente', items: [{ href: '/residente', label: 'Inicio', icon: Home }, { href: '/residente/qr', label: 'Mi QR', icon: QrCode }, { href: '/residente/finanzas', label: 'Finanzas', icon: Wallet }, { href: '/residente/amenidades', label: 'Amenidades', icon: Sparkles }, { href: '/residente/incidencias', label: 'Atención', icon: Ticket }] },
  RESIDENT_TENANT: { home: '/residente', label: 'Residente', items: [{ href: '/residente', label: 'Inicio', icon: Home }, { href: '/residente/qr', label: 'Mi QR', icon: QrCode }, { href: '/residente/finanzas', label: 'Finanzas', icon: Wallet }, { href: '/residente/amenidades', label: 'Amenidades', icon: Sparkles }, { href: '/residente/incidencias', label: 'Atención', icon: Ticket }] },
  SECURITY_GUARD: { home: '/seguridad', label: 'Seguridad', items: [{ href: '/seguridad', label: 'Inicio', icon: LayoutDashboard }, { href: '/seguridad/caseta', label: 'Caseta', icon: ShieldCheck }, { href: '/seguridad/caseta#paqueteria', label: 'Paquetería', icon: Package }] },
  CLUBHOUSE_STAFF: { home: '/clubhouse', label: 'Casa Club', items: [{ href: '/clubhouse', label: 'Inicio', icon: LayoutDashboard }, { href: '/clubhouse/scanner', label: 'Escáner QR', icon: QrCode }, { href: '/residente/amenidades', label: 'Agenda', icon: CalendarDays }] }
};

const pathLabels: Record<string, string> = { admin: 'Administración', residentes: 'Residentes', comunicados: 'Comunicados', configuracion: 'Configuración', residente: 'Residente', seguridad: 'Seguridad', clubhouse: 'Casa Club', tenant: 'Tenant', administradores: 'Administradores', superuser: 'Plataforma', finanzas: 'Finanzas', conciliaciones: 'Conciliaciones IA', amenidades: 'Amenidades', incidencias: 'Atención y Reportes', qr: 'Mi QR', paquetes: 'Paquetes', visitas: 'Visitas', garantias: 'Garantías', metricas: 'Métricas', tenants: 'Tenants', desarrollos: 'Desarrollos', clusters: 'Desarrollos y Clústeres', flags: 'Feature Flags', caseta: 'Caseta', scanner: 'Escáner' };

function getTitle(pathname: string, config: { label: string }): string {
  const last = pathname.split('/').filter(Boolean).pop();
  return last ? pathLabels[last] ?? config.label : 'Inicio';
}

function getBreadcrumbs(pathname: string): string[] {
  return pathname.split('/').filter(Boolean).map((part) => pathLabels[part] ?? part.replaceAll('-', ' '));
}

function getNavigationCapability(role: SessionRole, href: string): Capability | undefined {
  if (href.includes('/superuser/metricas')) return 'platform.metrics';
  if (href.includes('/superuser/tenants')) return 'platform.tenants';
  if (href.includes('/superuser/desarrollos')) return 'platform.structure';
  if (href.startsWith('/admin/residentes') || href.startsWith('/admin/configuracion')) return 'finance.manage';
  if (href.startsWith('/admin/finanzas') || href === '/admin') return 'finance.manage';
  if (href.startsWith('/admin/comunicados')) return 'finance.manage';
  if (href.startsWith('/admin/amenidades')) return 'amenities.manage';
  if (href.startsWith('/admin/incidencias')) return 'tickets.manage';
  if (href.startsWith('/tenant')) return 'warranty.manage';
  if (href.startsWith('/seguridad')) return 'access.scan';
  if (href.startsWith('/clubhouse')) return 'access.scan';
  if (href === '/residente/qr') return 'resident.qr';
  if (href === '/residente/finanzas') return 'resident.finance';
  if (href.startsWith('/residente/amenidades')) return role === 'RESIDENT_OWNER' || role === 'RESIDENT_TENANT' || role === 'CLUBHOUSE_STAFF' ? 'amenities.book' : 'amenities.manage';
  if (href.startsWith('/residente/incidencias')) return 'tickets.create';
  return undefined;
}

function NavigationLinks({ items, activeHref, closeOnClick = false }: { items: NavItem[]; activeHref?: string; closeOnClick?: boolean }) {
  return <nav className="space-y-1" aria-label="Menú principal">{items.map(({ href, label, icon: Icon }) => {
    const link = <Link href={href as never} key={href} className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm transition-colors hover:bg-slate-50 hover:text-slate-900 ${activeHref === href ? 'bg-blue-50 font-semibold text-blue-700' : 'text-slate-600'}`}><Icon size={18} strokeWidth={1.75} />{label}<ChevronRight className="ml-auto text-slate-300" size={15} /></Link>;
    return closeOnClick ? <SheetClose asChild key={href}>{link}</SheetClose> : link;
  })}</nav>;
}

export function AppShell({ context, children }: { context: ClusterContext; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const activeRole: SessionRole = context.role in roleConfig ? context.role : 'RESIDENT_OWNER';
  const config = roleConfig[activeRole];
  const visibleItems = config.items.filter((item) => { const capability = getNavigationCapability(activeRole, item.href); return !capability || hasCapability(activeRole, capability); });
  const title = getTitle(pathname, config);
  const isItemActive = (href: string) => {
    if (href === config.home) {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };
  const activeItem = visibleItems.find((item) => isItemActive(item.href));
  const isHub = pathname === config.home;
  const breadcrumbs = getBreadcrumbs(pathname);
  // En móvil todos los perfiles usan la misma experiencia de app: header compacto
  // y navegación inferior. La sidebar queda reservada exclusivamente para desktop.
  const isResident = activeRole === 'RESIDENT_OWNER' || activeRole === 'RESIDENT_TENANT';
  const hasMobileDrawer = false;
  const mobileBottomNav = true;

  const activeCluster = context.assignedClusters.find((c) => c.id === context.clusterId);
  const clusterDisplayName =
    context.role === 'SUPERUSER'
      ? 'Infraestructura Global'
      : context.role === 'TENANT_ADMIN'
      ? (activeCluster?.name || 'Corporativo Inmobiliario')
      : (activeCluster?.name ?? context.clusterName ?? 'Privada Activa');

  return (
    <div className="min-h-screen w-full bg-transparent text-slate-900">
      <div className="flex min-h-screen w-full">
        {/* Desktop Floating Liquid Glass Sidebar */}
        <aside className="sticky top-3 hidden h-[calc(100vh-1.5rem)] w-68 shrink-0 flex-col justify-between overflow-hidden m-3 rounded-3xl liquid-glass p-4 pb-5 z-30 md:flex shadow-lg border border-white/60">
          <div className="flex min-h-0 flex-1 flex-col">
            <Link
              href={config.home as never}
              className="block shrink-0 rounded-2xl p-2.5 hover:bg-white/70 border border-white/40 hover:border-white/80 transition-all liquid-glass-subtle"
            >
              <div className="flex items-center gap-2.5">
                <Image
                  src="/images/logo/qore-icon.png"
                  alt="Qore Living"
                  width={36}
                  height={36}
                  className="h-9 w-auto object-contain shrink-0"
                  priority
                />
                <div className="flex flex-col leading-tight min-w-0">
                  <div className="flex items-baseline gap-1">
                    <span className="text-base font-extrabold tracking-tight text-slate-900">Qore</span>
                    <span className="text-[11px] font-bold tracking-[0.16em] text-[#00875a] uppercase">LIVING</span>
                  </div>
                  <span className="truncate text-xs font-semibold text-blue-700 mt-0.5">{clusterDisplayName}</span>
                </div>
              </div>
              <div className="mt-2.5 border-t border-slate-200/50 pt-1.5 flex items-center justify-between">
                <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">{config.label}</span>
              </div>
            </Link>

            <nav className="mt-6 min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1" aria-label="Menú principal">
              {visibleItems.map(({ href, label, icon: Icon }) => {
                const active = isItemActive(href);
                return (
                  <Link
                    href={href as never}
                    key={href}
                    className={`flex min-h-11 items-center gap-3 rounded-2xl px-3.5 text-sm transition-all liquid-pill ${
                      active
                        ? 'liquid-glass-elevated font-semibold text-[#00875a] border border-white/80 shadow-xs'
                        : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                    }`}
                  >
                    <Icon size={18} strokeWidth={active ? 2.2 : 1.75} className={active ? 'text-[#00875a]' : 'text-slate-500'} />
                    <span>{label}</span>
                    <ChevronRight
                      className={`ml-auto transition-transform ${active ? 'text-[#00875a] translate-x-0.5' : 'text-slate-400/60'}`}
                      size={15}
                    />
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="shrink-0 rounded-2xl liquid-glass-subtle border border-white/60 p-3 shadow-none mt-3">
            <p className="truncate text-sm font-semibold text-slate-900">{context.displayName}</p>
            <Badge variant="outline" className="mt-1.5 border-slate-200/80 bg-white/80 text-[10px] text-slate-600 rounded-full font-medium">
              {context.role}
            </Badge>
          </div>
        </aside>

        {/* Main Workspace Area */}
        <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
          <header className="sticky top-0 z-30 border-b border-white/60 liquid-glass backdrop-blur-2xl">
            <div className="flex min-h-16 items-center gap-3 px-4 py-3 md:min-h-20 md:justify-between md:px-8 md:py-4">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  onClick={() => router.back()}
                  className={`min-h-10 gap-1.5 px-3 text-sm font-semibold text-slate-600 hover:text-slate-900 rounded-full liquid-glass-subtle md:hidden ${
                    isHub || isResident ? 'hidden' : 'inline-flex'
                  }`}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Volver
                </Button>
                {(isHub || isResident) && (
                  <Link href={config.home as never} className="md:hidden shrink-0 flex items-center">
                    <Image
                      src="/images/logo/qore-icon.png"
                      alt="Qore Living"
                      width={28}
                      height={28}
                      className="h-7 w-auto object-contain"
                      priority
                    />
                  </Link>
                )}
                <div className="min-w-0">
                  <div className="hidden items-center gap-2 text-xs font-medium text-slate-500 md:flex">
                    {breadcrumbs.map((crumb, index) => (
                      <span className="flex items-center gap-2" key={`${crumb}-${index}`}>
                        {index > 0 && <ChevronRight size={12} className="text-slate-400" />}
                        {crumb}
                      </span>
                    ))}
                  </div>
                  <h1 className={`truncate text-base font-bold text-slate-900 md:mt-1 md:block md:text-2xl ${isResident ? 'hidden' : ''}`}>
                    {title}
                  </h1>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                {context.role === 'SUPERUSER' ? (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass border border-white/80 text-xs font-medium text-slate-700 shadow-xs">
                    <Globe className="w-3.5 h-3.5 text-slate-500" />
                    <span>Consola Global</span>
                  </div>
                ) : (
                  <div className={isResident ? 'hidden md:block' : undefined}>
                    <ClusterSwitcher activeClusterId={context.clusterId} clusters={context.assignedClusters} role={context.role} />
                  </div>
                )}
                <NotificationsPopover />
                <UserAccountMenu context={context} />
              </div>
            </div>
          </header>

          <div className="w-full min-w-0 overflow-x-hidden p-4 pb-28 md:p-8 md:pb-12">
            {children}
          </div>
        </main>

        {/* Mobile PWA Floating Bottom Navigation */}
        {mobileBottomNav && (
          <nav
            aria-label="Navegación móvil"
            className="fixed bottom-3 inset-x-3 sm:inset-x-6 max-w-md mx-auto z-50 flex items-center justify-around px-3 py-1.5 rounded-full liquid-glass-elevated shadow-[0_12px_40px_rgba(15,23,42,0.12)] border border-white/80 md:hidden safe-bottom-margin"
          >
            {visibleItems.slice(0, 4).map(({ href, label, icon: Icon }) => {
              const active = isItemActive(href);
              return (
                <Link
                  href={href as never}
                  key={href}
                  className={`flex flex-col items-center justify-center gap-1 min-h-[46px] min-w-[56px] rounded-full px-2.5 py-1 transition-all liquid-pill ${
                    active
                      ? 'bg-[#00875a]/12 text-[#00875a] font-bold shadow-xs'
                      : 'text-slate-500 hover:text-slate-700 active:scale-95'
                  }`}
                >
                  <Icon size={19} strokeWidth={active ? 2.2 : 1.75} />
                  <span className="text-[10px] leading-tight tracking-tight">{label}</span>
                </Link>
              );
            })}
          </nav>
        )}
        <PwaInstallPrompt />
      </div>
    </div>
  );
}
