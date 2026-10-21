'use client';

import { ArrowLeft, BarChart3, Building2, CalendarDays, ChevronRight, Flag, Home, LayoutDashboard, LogOut, Menu, Package, QrCode, ShieldCheck, Sparkles, Ticket, Wallet, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { logoutAction } from '@/modules/auth/actions';
import { DemoSwitcher } from '@/shared/components/demo-switcher';
import type { ClusterContext, SessionRole } from '@/shared/lib/cluster-context';

type NavItem = { href: string; label: string; icon: typeof Home };

const roleConfig: Record<SessionRole, { home: string; label: string; items: NavItem[] }> = {
  SUPERUSER: { home: '/superuser/metricas', label: 'Platform Owner', items: [{ href: '/superuser/metricas', label: 'Métricas Globales', icon: BarChart3 }, { href: '/superuser/tenants', label: 'Tenants / Empresas', icon: Building2 }, { href: '/superuser/desarrollos', label: 'Desarrollos y Clústeres', icon: Flag }] },
  TENANT_ADMIN: { home: '/tenant', label: 'Tenant Admin', items: [{ href: '/tenant', label: 'Inicio', icon: LayoutDashboard }, { href: '/tenant/garantias', label: 'Garantías y Postventa', icon: ShieldCheck }] },
  LOCAL_ADMIN: { home: '/admin', label: 'Administrador Local', items: [{ href: '/admin', label: 'Inicio', icon: LayoutDashboard }, { href: '/admin/finanzas', label: 'Finanzas', icon: Wallet }, { href: '/admin/amenidades', label: 'Amenidades', icon: Sparkles }, { href: '/admin/incidencias', label: 'Incidencias', icon: Ticket }] },
  RESIDENT_OWNER: { home: '/residente', label: 'Residente', items: [{ href: '/residente', label: 'Inicio', icon: Home }, { href: '/residente/qr', label: 'Mi QR', icon: QrCode }, { href: '/residente/finanzas', label: 'Finanzas', icon: Wallet }, { href: '/residente/amenidades', label: 'Amenidades', icon: Sparkles }, { href: '/residente/incidencias', label: 'Incidencias', icon: Ticket }] },
  RESIDENT_TENANT: { home: '/residente', label: 'Residente', items: [{ href: '/residente', label: 'Inicio', icon: Home }, { href: '/residente/qr', label: 'Mi QR', icon: QrCode }, { href: '/residente/finanzas', label: 'Finanzas', icon: Wallet }, { href: '/residente/amenidades', label: 'Amenidades', icon: Sparkles }, { href: '/residente/incidencias', label: 'Incidencias', icon: Ticket }] },
  SECURITY_GUARD: { home: '/seguridad', label: 'Seguridad', items: [{ href: '/seguridad', label: 'Inicio', icon: LayoutDashboard }, { href: '/seguridad/caseta', label: 'Caseta', icon: ShieldCheck }, { href: '/seguridad/caseta#paqueteria', label: 'Paquetería', icon: Package }] },
  CLUBHOUSE_STAFF: { home: '/clubhouse', label: 'Casa Club', items: [{ href: '/clubhouse', label: 'Inicio', icon: LayoutDashboard }, { href: '/clubhouse/scanner', label: 'Escáner QR', icon: QrCode }, { href: '/residente/amenidades', label: 'Agenda', icon: CalendarDays }] }
};

const pathLabels: Record<string, string> = { admin: 'Administración', residente: 'Residente', seguridad: 'Seguridad', clubhouse: 'Casa Club', tenant: 'Tenant', superuser: 'Plataforma', finanzas: 'Finanzas', amenidades: 'Amenidades', incidencias: 'Incidencias', qr: 'Mi QR', paquetes: 'Paquetes', visitas: 'Visitas', garantias: 'Garantías', metricas: 'Métricas', tenants: 'Tenants', desarrollos: 'Desarrollos', flags: 'Feature Flags', caseta: 'Caseta', scanner: 'Escáner' };

function getTitle(pathname: string, config: { label: string }): string {
  const last = pathname.split('/').filter(Boolean).pop();
  return last ? pathLabels[last] ?? config.label : 'Inicio';
}

function getBreadcrumbs(pathname: string): string[] {
  return pathname.split('/').filter(Boolean).map((part) => pathLabels[part] ?? part.replaceAll('-', ' '));
}

export function AppShell({ context, children }: { context: ClusterContext; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const config = roleConfig[context.role];
  const title = getTitle(pathname, config);
  const activeItem = config.items.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  const isHub = pathname === config.home;
  const breadcrumbs = getBreadcrumbs(pathname);
  const hasMobileDrawer = context.role !== 'RESIDENT_OWNER' && context.role !== 'RESIDENT_TENANT';
  const mobileBottomNav = context.role === 'RESIDENT_OWNER' || context.role === 'RESIDENT_TENANT' || context.role === 'SECURITY_GUARD';

  return <div className="min-h-screen w-full bg-[#F4F6F9] text-slate-900"><div className="flex min-h-screen w-full"><aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between overflow-hidden border-r border-slate-200/70 bg-white p-4 pb-6 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)] md:flex"><div className="flex min-h-0 flex-1 flex-col"><Link href={config.home as never} className="block shrink-0 rounded-2xl p-3 hover:bg-slate-50"><p className="text-lg font-bold text-slate-900">QoreLiving</p><p className="mt-1 truncate text-xs text-blue-700">Senderos Mz 18 Lt 1</p><p className="mt-1 text-[11px] text-slate-500">{config.label}</p></Link><nav className="mt-8 min-h-0 flex-1 space-y-1 overflow-y-auto pr-1" aria-label="Menú principal">{config.items.map(({ href, label, icon: Icon }) => <Link href={href as never} key={href} className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm transition-all duration-150 hover:bg-slate-50 hover:text-slate-900 ${activeItem?.href === href ? 'bg-blue-50 font-semibold text-blue-700' : 'text-slate-600'}`}><Icon size={18} />{label}<ChevronRight className="ml-auto text-slate-300" size={15} /></Link>)}</nav></div><div className="shrink-0 rounded-2xl border border-slate-200/70 bg-slate-50 p-3"><p className="truncate text-sm font-semibold text-slate-900">{context.displayName}</p><p className="mt-1 text-xs text-slate-500">{context.role}</p></div></aside><main className="min-w-0 flex-1 overflow-y-auto"><header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur"><div className="flex min-h-16 items-center gap-3 px-4 py-3 md:min-h-20 md:justify-between md:px-8 md:py-4"><div className="flex min-w-0 flex-1 items-center gap-3"><button type="button" onClick={() => router.back()} className={`min-h-11 items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-900 md:hidden ${isHub ? 'hidden' : 'flex'}`}><ArrowLeft className="h-4 w-4" />Volver</button>{hasMobileDrawer && <button type="button" aria-label={drawerOpen ? 'Cerrar menú' : 'Abrir menú'} onClick={() => setDrawerOpen((value) => !value)} className="grid h-11 w-11 place-items-center rounded-xl border border-slate-200 text-slate-600 md:hidden">{drawerOpen ? <X size={19} /> : <Menu size={19} />}</button>}<div className="min-w-0"><div className="hidden items-center gap-2 text-xs text-slate-500 md:flex">{breadcrumbs.map((crumb, index) => <span className="flex items-center gap-2" key={`${crumb}-${index}`}>{index > 0 && <ChevronRight size={12} />}{crumb}</span>)}</div><h1 className="truncate text-base font-semibold text-slate-900 md:mt-1 md:text-2xl">{title}</h1></div></div><div className="flex shrink-0 items-center gap-3"><span className="hidden rounded-full bg-slate-100 px-3 py-2 text-xs text-slate-500 lg:inline">{context.displayName}</span><DemoSwitcher /></div></div>{drawerOpen && <div className="border-t border-slate-200 bg-white p-3 md:hidden"><nav className="space-y-1" aria-label="Menú móvil">{config.items.map(({ href, label, icon: Icon }) => <Link href={href as never} onClick={() => setDrawerOpen(false)} key={href} className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900"><Icon size={18} />{label}</Link>)}</nav><form action={logoutAction} className="mt-2"><button type="submit" className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900"><LogOut size={18} />Cerrar sesión</button></form></div>}</header><div className="w-full bg-[#F4F6F9] p-4 pb-10 md:p-8">{children}</div></main>{mobileBottomNav && <nav aria-label="Navegación móvil" className="fixed bottom-0 left-0 right-0 z-50 mx-auto flex w-full max-w-md justify-around border-t border-slate-200/80 bg-white/90 px-6 py-2.5 text-slate-400 shadow-[0_-4px_20px_rgba(0,0,0,0.03)] backdrop-blur-lg">{config.items.slice(0, 4).map(({ href, label, icon: Icon }) => <Link href={href as never} key={href} className={`flex min-h-11 min-w-14 flex-col items-center justify-center gap-1 rounded-xl px-2 text-[10px] ${activeItem?.href === href ? 'text-emerald-600' : 'text-slate-400 hover:text-slate-600'}`}><Icon size={18} strokeWidth={1.75} /><span>{label}</span></Link>)}</nav>}</div></div>;
}
