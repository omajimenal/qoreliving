'use client';

import { useState, useTransition } from 'react';
import {
  AlertCircle,
  Bell,
  BellRing,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Phone,
  Shield,
  ShieldAlert,
  Smartphone,
  Sparkles,
  User,
  Building,
  Globe,
  Home,
  Monitor,
  Moon,
  Sun,
  Palette,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { changePasswordAction, logoutAction } from '@/modules/auth/actions';
import { useTheme, type Theme } from '@/shared/components/theme-provider';
import { usePushNotifications } from '@/shared/hooks/use-push-notifications';
import type { ClusterContext, SessionRole } from '@/shared/lib/cluster-context';

const roleMeta: Record<
  SessionRole,
  { label: string; badge: string; icon: typeof Shield; description: string; scope: string }
> = {
  SUPERUSER: {
    label: 'Platform Owner',
    badge: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-950/40 dark:text-violet-300',
    icon: Globe,
    description:
      'Acceso global de infraestructura. Control multi-tenant de empresas desarrolladoras, licencias y métricas SaaS.',
    scope: 'Alcance Global (Todos los Tenants y Privadas)',
  },
  TENANT_ADMIN: {
    label: 'Tenant Admin',
    badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-300',
    icon: Building,
    description:
      'Gestión corporativa para la desarrolladora inmobiliaria. Supervisión de desarrollos, entregas y garantías.',
    scope: 'Empresa Desarrolladora / Inmobiliaria',
  },
  LOCAL_ADMIN: {
    label: 'Administrador Local',
    badge: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-950/40 dark:text-blue-300',
    icon: Shield,
    description:
      'Operación directa del fraccionamiento. Control de residentes, cuotas de mantenimiento, amenidades y accesos.',
    scope: 'Fraccionamiento y Privadas Asignadas',
  },
  RESIDENT_OWNER: {
    label: 'Residente Propietario',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300',
    icon: Home,
    description:
      'Acceso habitacional. Generación de pases QR, reservación de amenidades, consulta de cuotas y reportes.',
    scope: 'Unidad Residencial Activa',
  },
  RESIDENT_TENANT: {
    label: 'Residente Inquilino',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300',
    icon: Home,
    description:
      'Acceso habitacional en calidad de arrendatario para servicios condominales autorizados.',
    scope: 'Unidad Residencial Activa',
  },
  SECURITY_GUARD: {
    label: 'Oficial de Caseta',
    badge: 'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/30 dark:bg-orange-950/40 dark:text-orange-300',
    icon: Shield,
    description:
      'Control de acceso vehicular y peatonal. Validación de códigos QR dinámicos y recepción de paquetería.',
    scope: 'Caseta de Vigilancia',
  },
  CLUBHOUSE_STAFF: {
    label: 'Staff Casa Club',
    badge: 'border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-500/30 dark:bg-purple-950/40 dark:text-purple-300',
    icon: Sparkles,
    description:
      'Supervisión y control de amenidades, áreas comunes y validación de asistentes en eventos.',
    scope: 'Casa Club y Amenidades',
  },
};

export function AccountView({ context }: { context: ClusterContext }) {
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isPending, startTransition] = useTransition();

  const { theme, setTheme, resolvedTheme } = useTheme();

  const {
    isSupported,
    isSubscribed,
    permission,
    isLoading: pushLoading,
    error: pushError,
    isIosSafariNotInstalled,
    subscribe,
    syncCurrentSubscription,
  } = usePushNotifications();

  const [subscribeStatus, setSubscribeStatus] = useState<{ message: string; isError?: boolean } | null>(null);

  const handleSubscribe = async () => {
    setSubscribeStatus(null);
    const res = await subscribe();
    if (res.success) {
      setSubscribeStatus({ message: '¡Notificaciones Web Push vinculadas con éxito a esta cuenta!' });
    } else if (res.error) {
      setSubscribeStatus({ message: res.error, isError: true });
    }
  };

  let statusBadgeClass =
    'border-slate-200/80 bg-slate-100/80 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300';
  let statusLabel = 'Pendiente de activar';
  let StatusIcon = AlertCircle;

  if (isIosSafariNotInstalled) {
    statusBadgeClass =
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-300';
    statusLabel = 'En iOS: agrega la app a Inicio primero';
    StatusIcon = Smartphone;
  } else if (permission === 'denied') {
    statusBadgeClass =
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300';
    statusLabel = 'Permiso denegado';
    StatusIcon = AlertCircle;
  } else if (isSubscribed) {
    statusBadgeClass =
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300';
    statusLabel = 'Activadas';
    StatusIcon = CheckCircle2;
  }

  const meta = roleMeta[context.role] ?? roleMeta.LOCAL_ADMIN;
  const RoleIcon = meta.icon;

  const handlePasswordSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    const form = new FormData(e.currentTarget);
    const newPass = String(form.get('newPassword') ?? '');
    const confirmPass = String(form.get('confirmPassword') ?? '');

    if (newPass.length < 8) {
      setPasswordError('La nueva contraseña debe tener mínimo 8 caracteres.');
      return;
    }
    if (newPass !== confirmPass) {
      setPasswordError('Las contraseñas no coinciden.');
      return;
    }

    startTransition(async () => {
      try {
        const res = await changePasswordAction(form);
        setPasswordSuccess(res.message);
        (e.target as HTMLFormElement).reset();
      } catch (err) {
        setPasswordError(err instanceof Error ? err.message : 'Error al cambiar la contraseña.');
      }
    });
  };

  const themeOptions: { id: Theme; label: string; icon: typeof Monitor; note: string }[] = [
    {
      id: 'system',
      label: 'Sistema',
      icon: Monitor,
      note: 'Detecta el modo de iOS / macOS / Windows',
    },
    {
      id: 'light',
      label: 'Claro',
      icon: Sun,
      note: 'Liquid Glass ambiente diurno',
    },
    {
      id: 'dark',
      label: 'Oscuro',
      icon: Moon,
      note: 'Obsidiana profunda con brillo esmeralda',
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6 sm:space-y-8 pb-12">
      {/* Encabezado Liquid Glass */}
      <header className="liquid-glass-elevated rounded-[2.25rem] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-white/80 dark:border-white/10">
        <div>
          <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0284C7] bg-[#0284C7]/10 dark:text-sky-400 dark:bg-sky-500/15 border border-[#0284C7]/20 dark:border-sky-500/25">
            Seguridad de Cuenta
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Mi Cuenta y Preferencias
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Gestiona tus credenciales personales, apariencia de la interfaz y nivel de acceso autorizado.
          </p>
        </div>

        <span className="liquid-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold self-start sm:self-center border border-slate-200/80 dark:border-white/10 bg-white/70 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 shadow-xs">
          <RoleIcon size={14} className="text-[#0284C7] dark:text-sky-400" />
          <span>{meta.label}</span>
        </span>
      </header>

      {/* SECCIÓN NUEVA: APARIENCIA DE LA INTERFAZ (DARK / LIGHT / SISTEMA) */}
      <div className="overflow-hidden rounded-[2.25rem] liquid-glass-elevated border border-white/80 dark:border-white/10 shadow-sm">
        <div className="border-b border-white/20 dark:border-white/10 bg-white/40 dark:bg-slate-800/40 p-6">
          <div className="flex items-center gap-3.5">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
              <Palette size={24} />
            </span>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Apariencia de la Interfaz
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Personaliza la estética de visualización en tu dispositivo. Compatible con iOS Liquid Glass diurno y nocturno.
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {/* Segmented Control iOS Style */}
          <div className="liquid-glass-subtle rounded-2xl p-1.5 flex flex-col sm:flex-row gap-2 border border-white/60 dark:border-white/10">
            {themeOptions.map(({ id, label, icon: Icon, note }) => {
              const active = theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTheme(id)}
                  className={`liquid-pill flex-1 flex flex-col sm:flex-row items-center justify-center gap-2.5 py-3 px-4 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'liquid-glass-elevated shadow-md text-[#00875a] dark:text-emerald-400 border border-white/90 dark:border-emerald-500/30 scale-[1.01]'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5'
                  }`}
                  aria-pressed={active}
                >
                  <Icon
                    size={18}
                    strokeWidth={active ? 2.2 : 1.75}
                    className={active ? 'text-[#00875a] dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}
                  />
                  <span>{label}</span>
                  {id === 'system' && (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-200/60 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                      Auto
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1 pt-1">
            <span>
              Modo activo: <strong className="font-semibold text-slate-800 dark:text-slate-200 capitalize">{resolvedTheme === 'dark' ? 'Oscuro' : 'Claro'}</strong>
              {theme === 'system' && ' (Sincronizado con tu sistema operativo)'}
            </span>
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              Preferencias guardadas localmente
            </span>
          </div>
        </div>
      </div>

      {/* SECCIÓN: NOTIFICACIONES PUSH EN ESTE DISPOSITIVO */}
      <div className="overflow-hidden rounded-[2.25rem] liquid-glass-elevated border border-white/80 dark:border-white/10 shadow-sm">
        <div className="border-b border-white/20 dark:border-white/10 bg-white/40 dark:bg-slate-800/40 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sky-500/10 text-sky-600 dark:bg-sky-500/20 dark:text-sky-400">
                <BellRing size={24} />
              </span>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Notificaciones Push en este Dispositivo
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Alertas directas e instantáneas de accesos, paquetería, cuotas, amenidades y avisos comunitarios.
                </p>
              </div>
            </div>

            <span className={`liquid-pill px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 border shadow-xs ${statusBadgeClass}`}>
              <StatusIcon size={14} />
              <span>{statusLabel}</span>
            </span>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Alerta contextual para iOS Safari no instalado */}
          {isIosSafariNotInstalled && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-950/40 p-4 text-xs text-amber-900 dark:text-amber-200 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <Smartphone size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
                Requisito de Apple iOS / iPadOS
              </p>
              <p className="leading-relaxed text-amber-800 dark:text-amber-300">
                Apple exige que la aplicación esté agregada a tu pantalla de Inicio para permitir el envío de notificaciones push.
                Pulsa el botón <strong>Compartir</strong> en Safari y selecciona <strong>"Agregar a Inicio"</strong>. Luego abre QoreLiving desde tu icono de inicio para activarlas.
              </p>
            </div>
          )}

          {/* Banner de feedback o error */}
          {(subscribeStatus || pushError) && (
            <div
              className={`flex items-start gap-2.5 rounded-2xl border p-4 text-xs font-medium animate-in fade-in ${
                subscribeStatus?.isError || pushError
                  ? 'border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                  : 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              {subscribeStatus?.isError || pushError ? (
                <AlertCircle size={16} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              )}
              <span>{subscribeStatus?.message || pushError}</span>
            </div>
          )}

          {/* Grilla informativa de capacidades */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl liquid-glass-subtle p-4 border border-white/60 dark:border-white/10">
              <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Protocolo</p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-200">Web Push VAPID RFC 8292</p>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                Entrega criptográfica con llaves públicas/privadas ECDSA P-256.
              </p>
            </div>

            <div className="rounded-2xl liquid-glass-subtle p-4 border border-white/60 dark:border-white/10">
              <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Cobertura</p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-200">Buzón + Push Nativo</p>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                Sincronización dual: campana interna y alertas flotantes en pantalla.
              </p>
            </div>

            <div className="rounded-2xl liquid-glass-subtle p-4 border border-white/60 dark:border-white/10">
              <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Dispositivos</p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-200">Multi-terminal</p>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                Recibe en iPhone, Android, Mac y PC simultáneamente.
              </p>
            </div>
          </div>

          {/* Barra de acciones */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {isSubscribed ? (
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 py-1">
                  <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Las notificaciones push están vinculadas y operativas en este navegador.</span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSubscribe}
                  disabled={pushLoading}
                  className="liquid-pill h-9 border-slate-200/80 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-all cursor-pointer inline-flex items-center gap-1.5"
                  title="Re-sincronizar el token push de este iPhone/navegador a la sesión actual"
                >
                  {pushLoading ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Smartphone size={13} className="text-blue-600 dark:text-blue-400" />
                  )}
                  <span>Sincronizar este dispositivo</span>
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                onClick={handleSubscribe}
                disabled={pushLoading || isIosSafariNotInstalled}
                className="liquid-pill h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm active:scale-[0.98] transition-all cursor-pointer gap-2"
              >
                {pushLoading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Activando...</span>
                  </>
                ) : (
                  <>
                    <Bell size={16} />
                    <span>Activar Notificaciones</span>
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Tarjeta 1: Perfil y Nivel de Acceso */}
      <div className="overflow-hidden rounded-[2.25rem] liquid-glass-elevated border border-white/80 dark:border-white/10 shadow-sm">
        <div className="border-b border-white/20 dark:border-white/10 bg-white/40 dark:bg-slate-800/40 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#0284C7]/10 text-[#0284C7] dark:bg-sky-500/20 dark:text-sky-400">
                <User size={24} />
              </span>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {context.displayName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {context.email}
                </p>
              </div>
            </div>

            <span className={`liquid-pill px-3 py-1 font-semibold text-xs inline-flex items-center gap-1.5 ${meta.badge}`}>
              <RoleIcon size={13} />
              {meta.label}
            </span>
          </div>
        </div>

        <div className="grid gap-6 p-6 sm:grid-cols-2">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Rol del Sistema
            </p>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{meta.label}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{meta.description}</p>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Alcance de Autorización
            </p>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{meta.scope}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {context.role === 'SUPERUSER'
                ? 'Esta cuenta no está acotada a una privada local; administra la plataforma de forma integral.'
                : 'Tus permisos operan estrictamente dentro de la entidad y clúster correspondientes.'}
            </p>
          </div>

          <div className="space-y-1 sm:col-span-2 rounded-2xl liquid-glass-subtle p-4 border border-white/60 dark:border-white/10">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Shield size={15} className="text-[#0284C7] dark:text-sky-400" />
              Identificador Único de Usuario (UUID)
            </div>
            <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400 select-all">{context.userId}</p>
          </div>
        </div>
      </div>

      {/* Tarjeta 2: Cambio de Contraseña */}
      <div className="rounded-[2.25rem] liquid-glass p-6 sm:p-7 border border-white/70 dark:border-white/10 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
            <KeyRound size={20} />
          </span>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Actualizar Contraseña</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Modifica tu clave de acceso. Se recomienda usar al menos 8 caracteres con números y símbolos.
            </p>
          </div>
        </div>

        <div>
          <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-xl">
            {passwordSuccess && (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-xs font-semibold text-emerald-800 dark:text-emerald-200 animate-in fade-in">
                <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                {passwordSuccess}
              </div>
            )}

            {passwordError && (
              <div className="flex items-center gap-2 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/40 p-4 text-xs font-semibold text-rose-800 dark:text-rose-200 animate-in fade-in">
                <ShieldAlert size={16} className="text-rose-600 dark:text-rose-400 shrink-0" />
                {passwordError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Contraseña Actual <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  required
                  type={showCurrent ? 'text' : 'password'}
                  name="currentPassword"
                  placeholder="Tu contraseña actual"
                  className="liquid-input h-11 w-full px-3.5 pr-10 text-sm text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                >
                  {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Nueva Contraseña <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    required
                    minLength={8}
                    type={showNew ? 'text' : 'password'}
                    name="newPassword"
                    placeholder="Mínimo 8 caracteres"
                    className="liquid-input h-11 w-full px-3.5 pr-10 text-sm text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew(!showNew)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                  >
                    {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Confirmar Contraseña <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    required
                    minLength={8}
                    type={showConfirm ? 'text' : 'password'}
                    name="confirmPassword"
                    placeholder="Repite la contraseña"
                    className="liquid-input h-11 w-full px-3.5 pr-10 text-sm text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                  >
                    {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                disabled={isPending}
                className="liquid-pill h-11 bg-[#0284C7] dark:bg-sky-600 px-6 font-semibold text-white shadow-sm hover:bg-[#0369A1] dark:hover:bg-sky-500 active:scale-[0.98] transition-all cursor-pointer"
              >
                {isPending ? 'Guardando...' : 'Actualizar Contraseña'}
              </Button>
            </div>
          </form>
        </div>
      </div>

      {/* Tarjeta 3: Seguridad de Sesión Activa */}
      <div className="rounded-[2.25rem] liquid-glass p-6 sm:p-7 space-y-4 border border-white/70 dark:border-white/10 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-500/10 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400">
            <Lock size={20} />
          </span>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Sesión y Mecanismos de Autenticación</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Detalles sobre la política de seguridad y protección criptográfica activa.
            </p>
          </div>
        </div>

        <div className="space-y-4 pt-2">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl liquid-glass-subtle p-4 border border-white/60 dark:border-white/10">
              <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Algoritmo de Token</p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-200">JWT HS256</p>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">Firmado con clave simétrica protegida.</p>
            </div>

            <div className="rounded-2xl liquid-glass-subtle p-4 border border-white/60 dark:border-white/10">
              <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Almacenamiento</p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-200">HttpOnly + SameSite</p>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">Inmune a ataques XSS por script.</p>
            </div>

            <div className="rounded-2xl liquid-glass-subtle p-4 border border-white/60 dark:border-white/10">
              <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Caducidad de Sesión</p>
              <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-200">8 Horas</p>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">Renovación tras reautenticación.</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-200/60 dark:border-white/10 pt-4">
            <div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">¿Deseas cerrar tu sesión activa?</p>
              <p className="text-xs text-slate-400 dark:text-slate-500">Esto invalidará el token en este navegador.</p>
            </div>

            <form action={logoutAction}>
              <Button
                type="submit"
                variant="outline"
                className="liquid-pill h-11 border-rose-200/80 dark:border-rose-500/30 bg-rose-50/50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100/60 dark:hover:bg-rose-900/60 font-semibold gap-2 cursor-pointer"
              >
                <LogOut size={16} />
                Cerrar Sesión
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
