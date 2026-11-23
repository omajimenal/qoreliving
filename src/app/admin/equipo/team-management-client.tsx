'use client';

import { useState, useTransition } from 'react';
import {
  AlertCircle,
  Building2,
  CalendarDays,
  CheckCircle2,
  Copy,
  KeyRound,
  Mail,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  createOperationalUserAction,
  resetOperationalUserPasswordAction,
  toggleOperationalUserStatusAction,
  type OperationalRole,
  type OperationalTeamMember,
} from '@/modules/admin/team-actions';

export function TeamManagementClient({
  initialMembers,
  clusterName,
  currentUserRole,
}: {
  initialMembers: OperationalTeamMember[];
  clusterName: string;
  currentUserRole: string;
}) {
  const [members, setMembers] = useState<OperationalTeamMember[]>(initialMembers);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'SECURITY_GUARD' | 'CLUBHOUSE_STAFF' | 'INACTIVE'>('ALL');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [resetModalData, setResetModalData] = useState<{ name: string; email: string; tempPass: string } | null>(null);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [copied, setCopied] = useState(false);

  const filteredMembers = members.filter((m) => {
    const matchesSearch =
      `${m.firstName} ${m.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.phone && m.phone.includes(searchTerm));

    if (!matchesSearch) return false;
    if (roleFilter === 'INACTIVE') return !m.isActive;
    if (roleFilter === 'SECURITY_GUARD') return m.role === 'SECURITY_GUARD' && m.isActive;
    if (roleFilter === 'CLUBHOUSE_STAFF') return m.role === 'CLUBHOUSE_STAFF' && m.isActive;
    return true;
  });

  const guardsCount = members.filter((m) => m.role === 'SECURITY_GUARD' && m.isActive).length;
  const staffCount = members.filter((m) => m.role === 'CLUBHOUSE_STAFF' && m.isActive).length;
  const inactiveCount = members.filter((m) => !m.isActive).length;

  async function handleToggleStatus(userId: string, currentActive: boolean) {
    const nextStatus = !currentActive;
    startTransition(async () => {
      try {
        const result = await toggleOperationalUserStatusAction(userId, nextStatus);
        if (result.success) {
          setMembers((prev) =>
            prev.map((m) => (m.id === userId ? { ...m, isActive: nextStatus } : m))
          );
        } else {
          setError(result.error || 'No fue posible actualizar el estado del usuario.');
        }
      } catch (err: any) {
        setError(err.message || 'Error al modificar el estatus.');
      }
    });
  }

  async function handleResetPassword(member: OperationalTeamMember) {
    setError('');
    startTransition(async () => {
      try {
        const result = await resetOperationalUserPasswordAction(member.id);
        if (result.success && result.tempPassword) {
          setResetModalData({
            name: `${member.firstName} ${member.lastName}`,
            email: member.email,
            tempPass: result.tempPassword,
          });
        } else {
          setError(result.error || 'No fue posible generar la contraseña temporal.');
        }
      } catch (err: any) {
        setError(err.message || 'Error al restablecer contraseña.');
      }
    });
  }

  function handleCopy(text: string) {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      {/* TARJETAS RESUMEN DE PERSONAL OPERATIVO */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <div
          onClick={() => setRoleFilter('ALL')}
          className={`cursor-pointer p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated shadow-sm flex flex-col justify-between min-h-[110px] transition ${
            roleFilter === 'ALL'
              ? 'border-blue-500 ring-1 ring-blue-500/20'
              : 'hover:border-slate-300 dark:hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              Personal Total
            </p>
            <span className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <UserCheck size={16} />
            </span>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-2">
              {members.length}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">
              Asignados a {clusterName}
            </p>
          </div>
        </div>

        <div
          onClick={() => setRoleFilter('SECURITY_GUARD')}
          className={`cursor-pointer p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated shadow-sm flex flex-col justify-between min-h-[110px] transition ${
            roleFilter === 'SECURITY_GUARD'
              ? 'border-orange-500 ring-1 ring-orange-500/20'
              : 'hover:border-slate-300 dark:hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              Guardias Caseta
            </p>
            <span className="w-8 h-8 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
              <ShieldCheck size={16} />
            </span>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-orange-600 dark:text-orange-400 mt-2">
              {guardsCount}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">
              Control de acceso y QR
            </p>
          </div>
        </div>

        <div
          onClick={() => setRoleFilter('CLUBHOUSE_STAFF')}
          className={`cursor-pointer p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated shadow-sm flex flex-col justify-between min-h-[110px] transition ${
            roleFilter === 'CLUBHOUSE_STAFF'
              ? 'border-emerald-500 ring-1 ring-emerald-500/20'
              : 'hover:border-slate-300 dark:hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              Staff Casa Club
            </p>
            <span className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Sparkles size={16} />
            </span>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 mt-2">
              {staffCount}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">
              Agenda y amenidades
            </p>
          </div>
        </div>

        <div
          onClick={() => setRoleFilter('INACTIVE')}
          className={`cursor-pointer p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated shadow-sm flex flex-col justify-between min-h-[110px] transition ${
            roleFilter === 'INACTIVE'
              ? 'border-rose-500 ring-1 ring-rose-500/20'
              : 'hover:border-slate-300 dark:hover:border-white/20'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              Bajas / Inactivos
            </p>
            <span className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <UserX size={16} />
            </span>
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400 mt-2">
              {inactiveCount}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">
              Acceso suspendido
            </p>
          </div>
        </div>
      </div>

      {/* BARRA DE BÚSQUEDA Y ACCIONES */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[260px] flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
              size={17}
            />
            <input
              type="text"
              placeholder="Buscar por nombre, correo o teléfono..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="liquid-input h-11 w-full pl-10 pr-4 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/70 dark:bg-white/10 p-1 shadow-sm text-xs font-semibold">
            <button
              type="button"
              onClick={() => setRoleFilter('ALL')}
              className={`liquid-pill px-3 py-1.5 transition ${
                roleFilter === 'ALL'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Todos ({members.length})
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('SECURITY_GUARD')}
              className={`liquid-pill px-3 py-1.5 transition ${
                roleFilter === 'SECURITY_GUARD'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Guardias ({guardsCount})
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('CLUBHOUSE_STAFF')}
              className={`liquid-pill px-3 py-1.5 transition ${
                roleFilter === 'CLUBHOUSE_STAFF'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Staff ({staffCount})
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('INACTIVE')}
              className={`liquid-pill px-3 py-1.5 transition ${
                roleFilter === 'INACTIVE'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Inactivos ({inactiveCount})
            </button>
          </div>
        </div>

        <Button
          onClick={() => {
            setError('');
            setCreateModalOpen(true);
          }}
          className="liquid-pill h-11 bg-blue-600 px-5 font-semibold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] cursor-pointer"
        >
          <Plus size={18} className="mr-1.5" />
          Dar de Alta Personal
        </Button>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3.5 text-sm font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle size={18} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* VISTA MÓVIL: TARJETAS (CARDS) */}
      <div className="grid gap-3.5 md:hidden">
        {filteredMembers.map((member) => {
          const isGuard = member.role === 'SECURITY_GUARD';
          return (
            <div
              key={member.id}
              className={`p-5 rounded-[2rem] liquid-glass-elevated shadow-sm space-y-4 border transition ${
                !member.isActive
                  ? 'border-rose-200 dark:border-rose-500/30 bg-rose-50/10'
                  : 'border-slate-200/80 dark:border-white/10'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${
                      isGuard
                        ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400'
                        : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {isGuard ? <ShieldCheck size={22} /> : <Sparkles size={22} />}
                  </span>
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-base">
                      {member.firstName} {member.lastName}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{member.email}</p>
                  </div>
                </div>

                <span
                  className={`liquid-pill px-2.5 py-1 text-[11px] font-bold ${
                    isGuard
                      ? 'border border-orange-500/20 bg-orange-500/10 text-orange-700 dark:text-orange-300'
                      : 'border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {isGuard ? 'Caseta' : 'Casa Club'}
                </span>
              </div>

              {member.phone && (
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <Phone size={13} className="text-slate-400" />
                  <span>{member.phone}</span>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-2">
                <div>
                  {member.isActive ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 size={13} /> Activo
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                      <ShieldAlert size={13} /> Suspendido
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleResetPassword(member)}
                    className="liquid-pill h-9 px-3 text-xs font-semibold border-slate-200/80 dark:border-white/10"
                    title="Generar contraseña temporal para este usuario"
                  >
                    <KeyRound size={13} className="mr-1 text-amber-500" />
                    Reset
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleToggleStatus(member.id, member.isActive)}
                    className={`liquid-pill h-9 px-3 text-xs font-semibold border ${
                      member.isActive
                        ? 'border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/20'
                        : 'border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/20'
                    }`}
                  >
                    {member.isActive ? 'Suspender' : 'Reactivar'}
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* VISTA ESCRITORIO: TABLA DENSA */}
      <div className="hidden md:block overflow-hidden rounded-[2.25rem] liquid-glass shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/20 dark:border-white/10 bg-white/40 dark:bg-white/5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-6 py-4">Personal / Cargo</th>
                <th className="px-6 py-4">Correo Institucional</th>
                <th className="px-6 py-4">Teléfono</th>
                <th className="px-6 py-4 text-center">Rol Asignado</th>
                <th className="px-6 py-4 text-center">Estatus Acceso</th>
                <th className="px-6 py-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {filteredMembers.map((member) => {
                const isGuard = member.role === 'SECURITY_GUARD';
                return (
                  <tr
                    key={member.id}
                    className={`transition ${
                      !member.isActive
                        ? 'bg-rose-50/20 dark:bg-rose-500/10 hover:bg-rose-50/40 dark:hover:bg-rose-500/20'
                        : 'hover:bg-white/40 dark:hover:bg-white/5'
                    }`}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3.5">
                        <span
                          className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${
                            isGuard
                              ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400'
                              : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isGuard ? <ShieldCheck size={20} /> : <Sparkles size={20} />}
                        </span>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">
                            {member.firstName} {member.lastName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {isGuard ? 'Vigilancia y Caseta Principal' : 'Staff de Amenidades y Eventos'}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
                        {member.email}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300 text-xs">
                      {member.phone || '—'}
                    </td>

                    <td className="px-6 py-4 text-center">
                      <span
                        className={`liquid-pill inline-flex items-center gap-1 px-3 py-1 text-xs font-bold ${
                          isGuard
                            ? 'border border-orange-500/20 bg-orange-500/10 text-orange-700 dark:text-orange-300'
                            : 'border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {isGuard ? 'Guardia de Caseta' : 'Staff Casa Club'}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-center">
                      {member.isActive ? (
                        <span className="liquid-pill inline-flex items-center gap-1.5 border border-emerald-500/20 dark:border-emerald-500/30 bg-emerald-500/10 dark:bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 shadow-xs">
                          <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" /> Activo
                        </span>
                      ) : (
                        <span className="liquid-pill inline-flex items-center gap-1.5 border border-rose-500/20 dark:border-rose-500/30 bg-rose-500/10 dark:bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-700 dark:text-rose-300 shadow-xs">
                          <ShieldAlert size={13} className="text-rose-600 dark:text-rose-400" /> Suspendido
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleResetPassword(member)}
                          className="liquid-pill h-9 border border-amber-200/80 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/20 text-xs font-semibold cursor-pointer"
                          title="Restablecer clave temporal (Qore-XXXX)"
                        >
                          <KeyRound size={14} className="mr-1" />
                          Restablecer Clave
                        </Button>

                        {member.isActive ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleToggleStatus(member.id, member.isActive)}
                            className="liquid-pill h-9 border border-rose-200/80 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/20 text-xs font-semibold cursor-pointer"
                            title="Desactivar acceso temporal al guardia/staff"
                          >
                            <PauseCircle size={14} className="mr-1" />
                            Suspender
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleToggleStatus(member.id, member.isActive)}
                            className="liquid-pill h-9 border border-emerald-200/80 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/20 text-xs font-semibold cursor-pointer"
                            title="Reactivar acceso del personal operativo"
                          >
                            <PlayCircle size={14} className="mr-1" />
                            Reactivar
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredMembers.length === 0 && (
            <div className="p-12 text-center">
              <ShieldCheck size={36} className="mx-auto text-slate-300 dark:text-slate-600" />
              <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
                No se encontró personal operativo
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Registra guardias o staff usando el botón &quot;+ Dar de Alta Personal&quot;.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* MODAL: ALTA DE PERSONAL OPERATIVO */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setError('');
              const form = new FormData(event.currentTarget);
              startTransition(async () => {
                try {
                  const role = String(form.get('role')) as OperationalRole;
                  const res = await createOperationalUserAction({
                    firstName: String(form.get('firstName') ?? ''),
                    lastName: String(form.get('lastName') ?? ''),
                    email: String(form.get('email') ?? ''),
                    phone: String(form.get('phone') ?? ''),
                    role,
                    password: String(form.get('password') ?? ''),
                  });
                  if (res.ok && res.user) {
                    setMembers((prev) => [res.user!, ...prev]);
                    setCreateModalOpen(false);
                  }
                } catch (actionErr: any) {
                  setError(actionErr.message || 'No fue posible registrar al personal.');
                }
              });
            }}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-6 shadow-2xl animate-in zoom-in-95"
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-white/10">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  {clusterName} · Equipo Operativo
                </span>
                <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                  Dar de Alta Personal de Privada
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label htmlFor="role" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Puesto / Rol Operativo <span className="text-rose-500">*</span>
                </label>
                <select
                  id="role"
                  name="role"
                  required
                  defaultValue="SECURITY_GUARD"
                  className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="SECURITY_GUARD">Guardia de Caseta (SECURITY_GUARD) — Acceso a /seguridad</option>
                  <option value="CLUBHOUSE_STAFF">Staff de Casa Club (CLUBHOUSE_STAFF) — Acceso a /clubhouse</option>
                </select>
                <p className="mt-1 text-[11px] text-slate-400">
                  El rol otorga acceso exclusivo a la interfaz de seguridad (escaneo QR/paquetes) o de casa club.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="firstName" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Nombre(s) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="firstName"
                    required
                    name="firstName"
                    placeholder="Ej. Juan Manuel"
                    className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="lastName" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Apellido(s) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="lastName"
                    required
                    name="lastName"
                    placeholder="Ej. Hernández Soto"
                    className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Correo electrónico institucional <span className="text-rose-500">*</span>
                </label>
                <input
                  id="email"
                  required
                  type="email"
                  name="email"
                  placeholder="ej. caseta.norte@senderos18.com"
                  className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="phone" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Teléfono de caseta / móvil (Opcional)
                </label>
                <input
                  id="phone"
                  name="phone"
                  placeholder="Ej. 55 1234 5678"
                  className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Contraseña temporal inicial (Opcional)
                </label>
                <input
                  id="password"
                  name="password"
                  placeholder="Por defecto: QoreLiving2026!"
                  className="mt-1 h-10 w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white shadow-sm focus:border-blue-500 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  El usuario estará forzado a cambiar su contraseña en su primer inicio de sesión.
                </p>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3.5 text-sm font-medium text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-white/10">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateModalOpen(false)}
                className="h-11 rounded-2xl border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 font-semibold"
              >
                Cancelar
              </Button>
              <Button
                disabled={isPending}
                type="submit"
                className="h-11 rounded-2xl bg-blue-600 font-semibold text-white shadow-sm hover:bg-blue-700"
              >
                {isPending ? 'Registrando...' : 'Dar de Alta Personal'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: RESULTADO DE RESETEO DE CONTRASEÑA */}
      {resetModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <KeyRound size={24} />
              </span>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Contraseña Temporal Generada
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {resetModalData.name} ({resetModalData.email})
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Comparte esta clave con el guardia o personal. Al iniciar sesión, el sistema le solicitará cambiarla obligatoriamente.
            </p>

            <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 flex items-center justify-between">
              <span className="font-mono text-xl font-black text-amber-900 dark:text-amber-200 tracking-wider">
                {resetModalData.tempPass}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleCopy(resetModalData.tempPass)}
                className="liquid-pill h-9 gap-1 text-xs font-semibold"
              >
                {copied ? <CheckCircle2 size={15} className="text-emerald-500" /> : <Copy size={15} />}
                {copied ? 'Copiada' : 'Copiar'}
              </Button>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="button"
                onClick={() => setResetModalData(null)}
                className="liquid-pill h-10 bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold px-6"
              >
                Entendido
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
