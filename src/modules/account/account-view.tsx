'use client';

import { useState, useTransition } from 'react';
import {
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Phone,
  Shield,
  ShieldAlert,
  Sparkles,
  User,
  Building,
  Globe,
  Home,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { changePasswordAction, logoutAction } from '@/modules/auth/actions';
import type { ClusterContext, SessionRole } from '@/shared/lib/cluster-context';

const roleMeta: Record<
  SessionRole,
  { label: string; badge: string; icon: typeof Shield; description: string; scope: string }
> = {
  SUPERUSER: {
    label: 'Platform Owner',
    badge: 'border-violet-200 bg-violet-50 text-violet-700',
    icon: Globe,
    description:
      'Acceso global de infraestructura. Control multi-tenant de empresas desarrolladoras, licencias y métricas SaaS.',
    scope: 'Alcance Global (Todos los Tenants y Privadas)',
  },
  TENANT_ADMIN: {
    label: 'Tenant Admin',
    badge: 'border-amber-200 bg-amber-50 text-amber-700',
    icon: Building,
    description:
      'Gestión corporativa para la desarrolladora inmobiliaria. Supervisión de desarrollos, entregas y garantías.',
    scope: 'Empresa Desarrolladora / Inmobiliaria',
  },
  LOCAL_ADMIN: {
    label: 'Administrador Local',
    badge: 'border-blue-200 bg-blue-50 text-blue-700',
    icon: Shield,
    description:
      'Operación directa del fraccionamiento. Control de residentes, cuotas de mantenimiento, amenidades y accesos.',
    scope: 'Fraccionamiento y Privadas Asignadas',
  },
  RESIDENT_OWNER: {
    label: 'Residente Propietario',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    icon: Home,
    description:
      'Acceso habitacional. Generación de pases QR, reservación de amenidades, consulta de cuotas y reportes.',
    scope: 'Unidad Residencial Activa',
  },
  RESIDENT_TENANT: {
    label: 'Residente Inquilino',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    icon: Home,
    description:
      'Acceso habitacional en calidad de arrendatario para servicios condominales autorizados.',
    scope: 'Unidad Residencial Activa',
  },
  SECURITY_GUARD: {
    label: 'Oficial de Caseta',
    badge: 'border-orange-200 bg-orange-50 text-orange-700',
    icon: Shield,
    description:
      'Control de acceso vehicular y peatonal. Validación de códigos QR dinámicos y recepción de paquetería.',
    scope: 'Caseta de Vigilancia',
  },
  CLUBHOUSE_STAFF: {
    label: 'Staff Casa Club',
    badge: 'border-purple-200 bg-purple-50 text-purple-700',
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

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-12">
      {/* Encabezado */}
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#0284C7]">
          QoreLiving · Seguridad de Cuenta
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
          Mi Cuenta y Seguridad
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Gestiona tus credenciales personales, verifica tus privilegios y mantén protegida tu sesión.
        </p>
      </header>

      {/* Tarjeta 1: Perfil y Nivel de Acceso */}
      <Card className="overflow-hidden rounded-3xl border-slate-200/80 bg-white shadow-sm">
        <CardHeader className="border-b border-slate-100 bg-slate-50/50 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#0284C7]/10 text-[#0284C7]">
                <User size={24} />
              </span>
              <div>
                <CardTitle className="text-lg font-bold text-slate-900">
                  {context.displayName}
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  {context.email}
                </CardDescription>
              </div>
            </div>

            <Badge variant="outline" className={`px-3 py-1 font-semibold text-xs ${meta.badge}`}>
              <RoleIcon size={13} className="mr-1.5" />
              {meta.label}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="grid gap-6 p-6 sm:grid-cols-2">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Rol del Sistema
            </p>
            <p className="text-sm font-bold text-slate-800">{meta.label}</p>
            <p className="text-xs text-slate-500 leading-relaxed">{meta.description}</p>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Alcance de Autorización
            </p>
            <p className="text-sm font-bold text-slate-800">{meta.scope}</p>
            <p className="text-xs text-slate-500 leading-relaxed">
              {context.role === 'SUPERUSER'
                ? 'Esta cuenta no está acotada a una privada local; administra la plataforma de forma integral.'
                : 'Tus permisos operan estrictamente dentro de la entidad y clúster correspondientes.'}
            </p>
          </div>

          <div className="space-y-1 sm:col-span-2 rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Shield size={15} className="text-[#0284C7]" />
              Identificador Único de Usuario (UUID)
            </div>
            <p className="mt-1 font-mono text-xs text-slate-500 select-all">{context.userId}</p>
          </div>
        </CardContent>
      </Card>

      {/* Tarjeta 2: Cambio de Contraseña */}
      <Card className="rounded-3xl border-slate-200/80 bg-white shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-600">
              <KeyRound size={20} />
            </span>
            <div>
              <CardTitle className="text-lg">Actualizar Contraseña</CardTitle>
              <CardDescription>
                Modifica tu clave de acceso. Se recomienda usar al menos 8 caracteres con números y símbolos.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-xl">
            {passwordSuccess && (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                {passwordSuccess}
              </div>
            )}

            {passwordError && (
              <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
                <ShieldAlert size={16} className="text-rose-600 shrink-0" />
                {passwordError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Contraseña Actual <span className="text-rose-500">*</span>
              </label>
              <div className="relative mt-1.5">
                <input
                  required
                  type={showCurrent ? 'text' : 'password'}
                  name="currentPassword"
                  placeholder="Tu contraseña actual"
                  className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 pr-10 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Nueva Contraseña <span className="text-rose-500">*</span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    required
                    minLength={8}
                    type={showNew ? 'text' : 'password'}
                    name="newPassword"
                    placeholder="Mínimo 8 caracteres"
                    className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 pr-10 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew(!showNew)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Confirmar Contraseña <span className="text-rose-500">*</span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    required
                    minLength={8}
                    type={showConfirm ? 'text' : 'password'}
                    name="confirmPassword"
                    placeholder="Repite la contraseña"
                    className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 pr-10 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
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
                className="h-11 rounded-2xl bg-[#0284C7] px-6 font-semibold text-white shadow-sm hover:bg-[#0369A1]"
              >
                {isPending ? 'Guardando...' : 'Actualizar Contraseña'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Tarjeta 3: Seguridad de Sesión Activa */}
      <Card className="rounded-3xl border-slate-200/80 bg-white shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-600">
              <Lock size={20} />
            </span>
            <div>
              <CardTitle className="text-lg">Sesión y Mecanismos de Autenticación</CardTitle>
              <CardDescription>
                Detalles sobre la política de seguridad y protección criptográfica activa.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-400 font-medium">Algoritmo de Token</p>
              <p className="mt-1 text-sm font-bold text-slate-800">JWT HS256</p>
              <p className="mt-1 text-[11px] text-slate-400">Firmado con clave simétrica protegida.</p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-400 font-medium">Almacenamiento</p>
              <p className="mt-1 text-sm font-bold text-slate-800">HttpOnly + SameSite</p>
              <p className="mt-1 text-[11px] text-slate-400">Inmune a ataques XSS por script.</p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              <p className="text-xs text-slate-400 font-medium">Caducidad de Sesión</p>
              <p className="mt-1 text-sm font-bold text-slate-800">8 Horas</p>
              <p className="mt-1 text-[11px] text-slate-400">Renovación tras reautenticación.</p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <div>
              <p className="text-sm font-bold text-slate-800">¿Deseas cerrar tu sesión activa?</p>
              <p className="text-xs text-slate-400">Esto invalidará el token en este navegador.</p>
            </div>

            <form action={logoutAction}>
              <Button
                type="submit"
                variant="outline"
                className="h-11 rounded-2xl border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 font-semibold gap-2"
              >
                <LogOut size={16} />
                Cerrar Sesión
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
