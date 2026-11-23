'use client';

import { useState, useTransition } from 'react';
import { ArrowLeft, BarChart3, Building2, CalendarDays, ChevronRight, Flag, Globe, Home, LayoutDashboard, LayoutGrid, Loader2, LogOut, Megaphone, Menu, Package, QrCode, Settings2, ShieldCheck, Sparkles, Ticket, Users, Wallet } from 'lucide-react';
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
import { PushAutoSync } from '@/shared/components/push-auto-sync';
import { hasCapability, type Capability } from '@/shared/lib/authorization';
import type { ClusterContext, SessionRole } from '@/shared/lib/cluster-context';

type NavItem = { href: string; label: string; icon: typeof Home };

const roleConfig: Record<SessionRole, { home: string; label: string; items: NavItem[] }> = {
  SUPERUSER: { home: '/superuser/metricas', label: 'Platform Owner', items: [{ href: '/superuser/metricas', label: 'Consola Plataforma', icon: BarChart3 }, { href: '/superuser/tenants', label: 'Tenants / Empresas', icon: Building2 }, { href: '/superuser/desarrollos', label: 'Desarrollos y Clústeres', icon: Flag }, { href: '/superuser/administradores', label: 'Administradores', icon: Users }] },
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
      { href: '/admin/equipo', label: 'Personal Caseta', icon: ShieldCheck },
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

const pathLabels: Record<string, string> = { admin: 'Administración', residentes: 'Residentes', equipo: 'Personal Operativo', comunicados: 'Comunicados', configuracion: 'Configuración', residente: 'Residente', seguridad: 'Seguridad', clubhouse: 'Casa Club', tenant: 'Tenant', administradores: 'Administradores', superuser: 'Plataforma', finanzas: 'Finanzas', conciliaciones: 'Conciliaciones IA', amenidades: 'Amenidades', incidencias: 'Atención y Reportes', qr: 'Mi QR', paquetes: 'Paquetes', visitas: 'Visitas', garantias: 'Garantías', metricas: 'Métricas', tenants: 'Tenants', desarrollos: 'Desarrollos', clusters: 'Desarrollos y Clústeres', flags: 'Feature Flags', caseta: 'Caseta', scanner: 'Escáner' };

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
  if (href.includes('/superuser/administradores')) return 'platform.structure';
  if (href.startsWith('/admin/residentes') || href.startsWith('/admin/configuracion') || href.startsWith('/admin/equipo')) return 'finance.manage';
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

export function AppShell({ context, children }: { context: ClusterContext; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, startLogoutTransition] = useTransition();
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
  const isResident = activeRole === 'RESIDENT_OWNER' || activeRole === 'RESIDENT_TENANT';
  const mobileBottomNav = true;

  const activeCluster = context.assignedClusters.find((c) => c.id === context.clusterId);
  const clusterDisplayName =
    context.role === 'SUPERUSER'
      ? 'Infraestructura Global'
      : context.role === 'TENANT_ADMIN'
      ? (activeCluster?.name || 'Corporativo Inmobiliario')
      : (activeCluster?.name ?? context.clusterName ?? 'Privada Activa');

  return (
    <div className="min-h-screen w-full bg-transparent text-slate-900 dark:text-slate-100">
      <div className="flex min-h-screen w-full">
        {/* Desktop Floating Liquid Glass Sidebar */}
        <aside className="sticky top-3 hidden h-[calc(100vh-1.5rem)] w-68 shrink-0 flex-col justify-between overflow-hidden m-3 rounded-3xl liquid-glass p-4 pb-5 z-30 md:flex shadow-lg border border-white/60 dark:border-white/10 dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.5)]">
          <div className="flex min-h-0 flex-1 flex-col">
            <Link
              href={config.home as never}
              className="block shrink-0 rounded-2xl p-2.5 hover:bg-white/70 dark:hover:bg-white/10 border border-white/40 dark:border-white/10 hover:border-white/80 dark:hover:border-white/20 transition-all liquid-glass-subtle"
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
                    <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">Qore</span>
                    <span className="text-[11px] font-bold tracking-[0.16em] text-[#00875a] dark:text-emerald-400 uppercase">LIVING</span>
                  </div>
                  <span className="truncate text-xs font-semibold text-blue-700 dark:text-sky-400 mt-0.5">{clusterDisplayName}</span>
                </div>
              </div>
              <div className="mt-2.5 border-t border-slate-200/50 dark:border-white/10 pt-1.5 flex items-center justify-between">
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{config.label}</span>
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
                        ? 'liquid-glass-elevated font-semibold text-[#00875a] dark:text-emerald-400 border border-white/80 dark:border-white/15 dark:bg-emerald-950/30 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon size={18} strokeWidth={active ? 2.2 : 1.75} className={active ? 'text-[#00875a] dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'} />
                    <span>{label}</span>
                    <ChevronRight
                      className={`ml-auto transition-transform ${active ? 'text-[#00875a] dark:text-emerald-400 translate-x-0.5' : 'text-slate-400/60 dark:text-slate-600'}`}
                      size={15}
                    />
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="shrink-0 rounded-2xl liquid-glass-subtle border border-white/60 dark:border-white/10 p-3 shadow-none mt-3">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{context.displayName}</p>
            <Badge variant="outline" className="mt-1.5 border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-[10px] text-slate-600 dark:text-slate-300 rounded-full font-medium">
              {context.role}
            </Badge>
          </div>
        </aside>

        {/* Main Workspace Area */}
        <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
          <header className="sticky top-0 z-30 border-b border-white/60 dark:border-white/10 liquid-glass backdrop-blur-2xl">
            <div className="flex min-h-16 items-center gap-3 px-4 py-3 md:min-h-20 md:justify-between md:px-8 md:py-4">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  onClick={() => router.back()}
                  className={`min-h-10 gap-1.5 px-3 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-full liquid-glass-subtle md:hidden ${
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
                  <div className="hidden items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 md:flex">
                    {breadcrumbs.map((crumb, index) => (
                      <span className="flex items-center gap-2" key={`${crumb}-${index}`}>
                        {index > 0 && <ChevronRight size={12} className="text-slate-400 dark:text-slate-500" />}
                        {crumb}
                      </span>
                    ))}
                  </div>
                  <h1 className={`truncate text-base font-bold text-slate-900 dark:text-white md:mt-1 md:block md:text-2xl ${isResident ? 'hidden' : ''}`}>
                    {title}
                  </h1>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                {context.role === 'SUPERUSER' ? (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass border border-white/80 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-300 shadow-xs">
                    <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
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

          <PushAutoSync />

          <div className="w-full min-w-0 overflow-x-hidden p-4 pb-28 md:p-8 md:pb-12">
            {children}
          </div>
        </main>

        {/* Mobile PWA Floating Bottom Navigation */}
        {mobileBottomNav && (
          <>
            <nav
              aria-label="Navegación móvil"
              className="fixed bottom-3 inset-x-3 sm:inset-x-6 max-w-md mx-auto z-40 flex items-center justify-around px-2 py-1.5 rounded-full liquid-glass-elevated shadow-[0_12px_40px_rgba(15,23,42,0.12)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.6)] border border-white/80 dark:border-white/10 md:hidden safe-bottom-margin"
            >
              {visibleItems.slice(0, 4).map(({ href, label, icon: Icon }) => {
                const active = isItemActive(href);
                return (
                  <Link
                    href={href as never}
                    key={href}
                    className={`flex flex-col items-center justify-center gap-1 min-h-[46px] min-w-[54px] rounded-full px-2 py-1 transition-all liquid-pill ${
                      active
                        ? 'bg-[#00875a]/12 dark:bg-[#00875a]/25 text-[#00875a] dark:text-emerald-400 font-bold shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 active:scale-95'
                    }`}
                  >
                    <Icon size={19} strokeWidth={active ? 2.2 : 1.75} />
                    <span className="text-[10px] leading-tight tracking-tight truncate max-w-[56px] text-center">{label}</span>
                  </Link>
                );
              })}

              {/* Botón interactivo "Más" (abre el Bottom Sheet con todos los módulos y opciones) */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[46px] min-w-[54px] rounded-full px-2 py-1 transition-all liquid-pill cursor-pointer ${
                  mobileMenuOpen
                    ? 'bg-[#00875a]/12 dark:bg-[#00875a]/25 text-[#00875a] dark:text-emerald-400 font-bold shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 active:scale-95'
                }`}
                aria-label="Más opciones de navegación"
              >
                <LayoutGrid size={19} strokeWidth={mobileMenuOpen ? 2.2 : 1.75} />
                <span className="text-[10px] leading-tight tracking-tight">Más</span>
              </button>
            </nav>

            {/* iOS Bottom Sheet "Más" */}
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetContent
                side="bottom"
                className="max-h-[88dvh] overflow-y-auto rounded-t-[2.25rem] border-t border-white/80 dark:border-white/10 bg-white/95 dark:bg-slate-950/95 p-5 pb-8 backdrop-blur-2xl shadow-2xl safe-bottom-margin md:hidden"
              >
                {/* Indicador táctil superior estilo iOS */}
                <div className="mx-auto -mt-1 mb-3 h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-700" />

                <SheetHeader className="p-0 text-left">
                  <div className="flex items-center justify-between pr-8">
                    <div className="flex items-center gap-2.5">
                      <Image
                        src="/images/logo/qore-icon.png"
                        alt="Qore Living"
                        width={32}
                        height={32}
                        className="h-8 w-auto object-contain"
                      />
                      <div>
                        <div className="flex items-baseline gap-1">
                          <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">Qore</span>
                          <span className="text-[10px] font-bold tracking-[0.16em] text-[#00875a] dark:text-emerald-400 uppercase">LIVING</span>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{config.label}</p>
                      </div>
                    </div>
                    <Badge variant="outline" className="border-slate-200/80 dark:border-white/10 bg-slate-100/80 dark:bg-white/5 text-[10px] font-medium text-slate-700 dark:text-slate-300 rounded-full px-2.5 py-0.5">
                      {context.displayName}
                    </Badge>
                  </div>
                  <SheetTitle className="sr-only">Menú de Navegación Completo</SheetTitle>
                </SheetHeader>

                {/* Conmutador de Privada en zona ergonómica del pulgar */}
                {context.role !== 'SUPERUSER' && context.assignedClusters.length > 1 && (
                  <div className="mt-4 rounded-2xl liquid-glass p-3 border border-slate-200/60 dark:border-white/10">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Cambiar de Privada / Clúster
                    </p>
                    <ClusterSwitcher activeClusterId={context.clusterId} clusters={context.assignedClusters} role={context.role} />
                  </div>
                )}

                {/* Lista Completa de Módulos */}
                <div className="mt-4 space-y-1">
                  <p className="px-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Módulos y Accesos
                  </p>
                  <div className="grid grid-cols-1 gap-1">
                    {visibleItems.map(({ href, label, icon: Icon }) => {
                      const active = isItemActive(href);
                      return (
                        <Link
                          key={href}
                          href={href as never}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`flex items-center gap-3.5 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                            active
                              ? 'bg-[#00875a]/12 dark:bg-[#00875a]/25 text-[#00875a] dark:text-emerald-400 border border-[#00875a]/30 shadow-xs'
                              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 active:scale-[0.99]'
                          }`}
                        >
                          <span className={`grid h-8 w-8 place-items-center rounded-xl ${
                            active
                              ? 'bg-[#00875a]/15 text-[#00875a] dark:text-emerald-400'
                              : 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400'
                          }`}>
                            <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                          </span>
                          <span className="flex-1">{label}</span>
                          {active ? (
                            <span className="text-[11px] font-bold text-[#00875a] dark:text-emerald-400">Activo</span>
                          ) : (
                            <ChevronRight size={15} className="text-slate-400 dark:text-slate-600" />
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {/* Accesos de Usuario y Salida */}
                <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-white/10 flex items-center gap-2.5">
                  <Link
                    href="/cuenta"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 flex items-center justify-center gap-2 min-h-[46px] rounded-2xl liquid-glass border border-slate-200/80 dark:border-white/10 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition active:scale-[0.98]"
                  >
                    <Settings2 size={16} />
                    <span>Mi Cuenta</span>
                  </Link>
                  <button
                    type="button"
                    disabled={isLoggingOut}
                    onClick={() => {
                      startLogoutTransition(async () => {
                        await logoutAction();
                      });
                    }}
                    className="flex items-center justify-center gap-1.5 min-h-[46px] px-5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition active:scale-[0.98] cursor-pointer disabled:opacity-60"
                  >
                    {isLoggingOut ? (
                      <Loader2 size={16} className="animate-spin text-rose-600 dark:text-rose-400" />
                    ) : (
                      <LogOut size={16} />
                    )}
                    <span>{isLoggingOut ? 'Saliendo...' : 'Salir'}</span>
                  </button>
                </div>
              </SheetContent>
            </Sheet>
          </>
        )}
        <PwaInstallPrompt />
      </div>
    </div>
  );
}
