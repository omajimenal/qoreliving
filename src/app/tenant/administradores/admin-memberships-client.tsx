'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderSync,
  Layers,
  Loader2,
  Lock,
  Mail,
  PlusCircle,
  Search,
  Shield,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  type AdminUserItem,
  type AvailableClusterItem,
  syncAdminClusterMembershipsAction,
  createLocalAdminAction,
} from '@/modules/tenancy/admin-actions';
import { ResetPasswordDialog } from '@/modules/auth/components/reset-password-dialog';
import { UserStatusActionDialog } from '@/modules/auth/components/user-status-action-dialog';
import { cn } from '@/lib/utils';

export function AdminMembershipsClient({
  initialAdministrators,
  availableClusters,
  currentUserRole,
  currentUserClusterId,
}: {
  initialAdministrators: AdminUserItem[];
  availableClusters: AvailableClusterItem[];
  currentUserRole?: string;
  currentUserClusterId?: string;
}) {
  const router = useRouter();
  const [administrators, setAdministrators] = useState<AdminUserItem[]>(initialAdministrators);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAdmin, setSelectedAdmin] = useState<AdminUserItem | null>(null);
  const [selectedClusterIds, setSelectedClusterIds] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Estados para creación de nuevo administrador
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createPending, setCreatePending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createSuccess, setCreateSuccess] = useState('');
  const [createForm, setCreateForm] = useState<{
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    clusterIds: string[];
  }>({
    firstName: '',
    lastName: '',
    email: '',
    password: 'QoreLiving2026!',
    clusterIds: availableClusters.length > 0 ? [availableClusters[0].id] : [],
  });

  const [roleFilter, setRoleFilter] = useState<'ALL' | 'TENANT_ADMIN' | 'LOCAL_ADMIN' | 'OPERATIONAL'>('ALL');

  const tenantAdminCount = administrators.filter((a) => a.role === 'TENANT_ADMIN').length;
  const localAdminCount = administrators.filter((a) => a.role === 'LOCAL_ADMIN').length;
  const operationalCount = administrators.filter(
    (a) => a.role === 'SECURITY_GUARD' || a.role === 'CLUBHOUSE_STAFF'
  ).length;

  const filteredAdmins = administrators.filter((admin) => {
    const matchesSearch =
      admin.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      admin.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      admin.role.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    if (roleFilter === 'TENANT_ADMIN') return admin.role === 'TENANT_ADMIN';
    if (roleFilter === 'LOCAL_ADMIN') return admin.role === 'LOCAL_ADMIN';
    if (roleFilter === 'OPERATIONAL')
      return admin.role === 'SECURITY_GUARD' || admin.role === 'CLUBHOUSE_STAFF';
    return true;
  });

  const handleOpenAssignModal = (admin: AdminUserItem) => {
    setSelectedAdmin(admin);
    setSelectedClusterIds(admin.assignedClusterIds || []);
    setFeedback(null);
  };

  const handleToggleCluster = (clusterId: string) => {
    setSelectedClusterIds((prev) =>
      prev.includes(clusterId) ? prev.filter((id) => id !== clusterId) : [...prev, clusterId]
    );
  };

  const handleToggleCreateCluster = (clusterId: string) => {
    setCreateForm((prev) => ({
      ...prev,
      clusterIds: prev.clusterIds.includes(clusterId)
        ? prev.clusterIds.filter((id) => id !== clusterId)
        : [...prev.clusterIds, clusterId],
    }));
  };

  const handleSaveAssignments = () => {
    if (!selectedAdmin) return;

    startTransition(async () => {
      try {
        const result = await syncAdminClusterMembershipsAction(
          selectedAdmin.id,
          selectedClusterIds,
          selectedAdmin.role
        );
        if (result.ok) {
          setFeedback({
            type: 'success',
            message: `Clústeres actualizados para ${selectedAdmin.fullName}.`,
          });
          setAdministrators((prev) =>
            prev.map((adm) =>
              adm.id === selectedAdmin.id
                ? { ...adm, assignedClusterIds: selectedClusterIds }
                : adm
            )
          );
          setSelectedAdmin(null);
          router.refresh();
        }
      } catch (err: any) {
        setFeedback({
          type: 'error',
          message: err.message || 'Error al guardar asignaciones de clúster.',
        });
      }
    });
  };

  const handleCreateAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setCreateSuccess('');

    if (!createForm.firstName.trim() || !createForm.lastName.trim() || !createForm.email.trim()) {
      setCreateError('Nombre, apellido y correo electrónico son obligatorios.');
      return;
    }

    if (createForm.clusterIds.length === 0) {
      setCreateError('Debes asignar al menos una privada al administrador.');
      return;
    }

    setCreatePending(true);
    try {
      const result = await createLocalAdminAction({
        firstName: createForm.firstName,
        lastName: createForm.lastName,
        email: createForm.email,
        password: createForm.password,
        clusterIds: createForm.clusterIds,
      });

      if (result.ok && result.admin) {
        setCreateSuccess(result.message);
        setAdministrators((prev) => [result.admin!, ...prev]);
        setTimeout(() => {
          setIsCreateOpen(false);
          setCreateSuccess('');
          router.refresh();
        }, 1200);
      }
    } catch (err: any) {
      setCreateError(err.message || 'Error al crear el administrador.');
    } finally {
      setCreatePending(false);
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'TENANT_ADMIN':
        return 'Tenant Admin';
      case 'LOCAL_ADMIN':
        return 'Admin Local';
      case 'CLUBHOUSE_STAFF':
        return 'Staff Casa Club';
      case 'SECURITY_GUARD':
        return 'Guardia';
      default:
        return role;
    }
  };

  return (
    <div className="space-y-6">
      {/* TARJETA SUPERIOR RESUMEN & BÚSQUEDA & ACCIÓN */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" size={17} />
          <input
            type="text"
            placeholder="Buscar por nombre, correo o rol..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="liquid-input w-full min-h-[44px] pl-10 pr-4 text-sm text-slate-800 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="liquid-pill min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white/70 dark:bg-white/10 border border-slate-200/80 dark:border-white/10 shadow-xs inline-flex items-center">
            <Users size={14} className="mr-1.5 text-blue-600 dark:text-blue-400" />
            {administrators.length} Administradores
          </span>
          <span className="liquid-pill min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white/70 dark:bg-white/10 border border-slate-200/80 dark:border-white/10 shadow-xs inline-flex items-center">
            <Building2 size={14} className="mr-1.5 text-emerald-600 dark:text-emerald-400" />
            {availableClusters.length} Privadas
          </span>

          <Button
            type="button"
            onClick={() => {
              setCreateForm({
                firstName: '',
                lastName: '',
                email: '',
                password: 'QoreLiving2026!',
                clusterIds: availableClusters.length > 0 ? [availableClusters[0].id] : [],
              });
              setCreateError('');
              setCreateSuccess('');
              setIsCreateOpen(true);
            }}
            className="liquid-pill min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-5 shadow-sm flex items-center gap-2 active:scale-[0.98] transition-all cursor-pointer shrink-0"
          >
            <UserPlus size={16} />
            <span>+ Nuevo Administrador</span>
          </Button>
        </div>
      </div>

      {/* FILTRO SEGMENTADO DE ROLES */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl liquid-glass w-fit border border-slate-200/70 dark:border-white/10">
        <button
          type="button"
          onClick={() => setRoleFilter('ALL')}
          className={cn(
            'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer',
            roleFilter === 'ALL'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          )}
        >
          Todos ({administrators.length})
        </button>
        <button
          type="button"
          onClick={() => setRoleFilter('TENANT_ADMIN')}
          className={cn(
            'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer',
            roleFilter === 'TENANT_ADMIN'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          )}
        >
          Tenant Admins ({tenantAdminCount})
        </button>
        <button
          type="button"
          onClick={() => setRoleFilter('LOCAL_ADMIN')}
          className={cn(
            'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer',
            roleFilter === 'LOCAL_ADMIN'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          )}
        >
          Admins Locales ({localAdminCount})
        </button>
        {operationalCount > 0 && (
          <button
            type="button"
            onClick={() => setRoleFilter('OPERATIONAL')}
            className={cn(
              'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer',
              roleFilter === 'OPERATIONAL'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            Operativos ({operationalCount})
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={cn(
            'flex items-center gap-2 rounded-2xl p-4 text-sm font-medium shadow-sm transition-all',
            feedback.type === 'success'
              ? 'border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
              : 'border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-800 dark:text-rose-300'
          )}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <X size={18} className="text-rose-600 dark:text-rose-400 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* LISTA DE ADMINISTRADORES */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredAdmins.map((admin) => {
          const assignedClusters = availableClusters.filter((c) =>
            admin.assignedClusterIds.includes(c.id)
          );

          return (
            <div
              key={admin.id}
              className="flex flex-col justify-between rounded-[2rem] liquid-glass p-5 transition-all hover:border-slate-300 dark:hover:border-white/20 hover:shadow-md"
            >
              <div className="space-y-4">
                {/* CABECERA USUARIO */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-700 dark:text-blue-300 font-bold">
                      {admin.fullName.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-slate-900 dark:text-white leading-tight">
                        {admin.fullName}
                      </h3>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">{admin.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {admin.isActive === false && (
                      <span className="liquid-pill px-2.5 py-0.5 border border-slate-300 dark:border-white/10 bg-slate-100 dark:bg-white/10 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Inactivo
                      </span>
                    )}
                    <span className="liquid-pill px-2.5 py-0.5 border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/10 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      {getRoleLabel(admin.role)}
                    </span>
                  </div>
                </div>

                {/* CLÚSTERES ASIGNADOS */}
                <div className="space-y-2 pt-1 border-t border-slate-200/60 dark:border-white/10">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">Privadas asignadas:</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {assignedClusters.length} de {availableClusters.length}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {assignedClusters.length > 0 ? (
                      assignedClusters.map((cluster) => (
                        <span
                          key={cluster.id}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200/70 dark:border-white/10 bg-white/60 dark:bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300"
                        >
                          <Building2 size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="truncate max-w-[150px]">{cluster.name}</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                        Sin privadas asignadas.
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* ACCIÓN: EDITAR ASIGNACIONES, ESTADO Y RESETEAR CONTRASEÑA */}
              <div className="mt-5 pt-3 border-t border-slate-200/60 dark:border-white/10 flex flex-wrap items-center justify-end gap-2">
                {currentUserRole && (
                  <>
                    <UserStatusActionDialog
                      targetUserId={admin.id}
                      targetUserName={admin.fullName}
                      targetUserEmail={admin.email}
                      targetUserRole={admin.role}
                      targetIsActive={admin.isActive ?? true}
                      clusterId={
                        admin.assignedClusterIds[0] ||
                        availableClusters[0]?.id ||
                        currentUserClusterId ||
                        ''
                      }
                      currentUserRole={currentUserRole}
                      currentUserClusterId={currentUserClusterId}
                      showStatusBadge={false}
                      triggerSize="sm"
                      triggerClassName="liquid-pill min-h-[40px] px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 dark:text-slate-100 dark:border-slate-700 cursor-pointer shadow-xs"
                    />
                    <ResetPasswordDialog
                      targetUserId={admin.id}
                      targetUserName={admin.fullName}
                      targetUserEmail={admin.email}
                      targetUserRole={admin.role}
                      clusterId={
                        admin.assignedClusterIds[0] ||
                        availableClusters[0]?.id ||
                        currentUserClusterId ||
                        ''
                      }
                      currentUserRole={currentUserRole}
                      currentUserClusterId={currentUserClusterId}
                      triggerVariant="outline"
                      triggerSize="sm"
                      triggerLabel="Restablecer clave"
                      triggerClassName="liquid-pill min-h-[40px] px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 dark:text-slate-100 dark:border-slate-700 cursor-pointer shadow-xs"
                    />
                  </>
                )}
                <Button
                  type="button"
                  onClick={() => handleOpenAssignModal(admin)}
                  variant="outline"
                  className="liquid-pill min-h-[40px] px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 dark:text-slate-100 dark:border-slate-700 text-xs font-semibold hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                >
                  <FolderSync size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>Gestionar Privadas</span>
                </Button>
              </div>
            </div>
          );
        })}

        {filteredAdmins.length === 0 && (
          <div className="col-span-full rounded-3xl border border-dashed border-slate-200 dark:border-white/10 bg-white/50 dark:bg-white/5 p-12 text-center">
            <Users size={36} className="mx-auto text-slate-400 dark:text-slate-500 mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No se encontraron administradores
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              Intenta con otro término de búsqueda o crea un nuevo administrador.
            </p>
          </div>
        )}
      </div>

      {/* MODAL: CREAR NUEVO ADMINISTRADOR */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl sm:max-w-xl max-h-[90vh] overflow-y-auto p-6">
          <DialogHeader className="border-b border-slate-100 dark:border-white/10 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300">
                <UserPlus size={20} />
              </span>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
                  Nuevo Administrador Local
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                  Registra un administrador y asígnale las privadas que gestionará.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleCreateAdminSubmit} className="space-y-4 pt-2">
            {createError && (
              <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3 text-xs text-rose-800 dark:text-rose-300">
                {createError}
              </div>
            )}
            {createSuccess && (
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
                <span>{createSuccess}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre(s) *
                </label>
                <input
                  required
                  type="text"
                  value={createForm.firstName}
                  onChange={(e) => setCreateForm({ ...createForm, firstName: e.target.value })}
                  placeholder="Ej. Carlos"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/5 px-3.5 text-base md:text-sm font-medium text-slate-900 dark:text-white focus:border-blue-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/40"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Apellido(s) *
                </label>
                <input
                  required
                  type="text"
                  value={createForm.lastName}
                  onChange={(e) => setCreateForm({ ...createForm, lastName: e.target.value })}
                  placeholder="Ej. Mendoza"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/5 px-3.5 text-base md:text-sm font-medium text-slate-900 dark:text-white focus:border-blue-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/40"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Correo Electrónico *
              </label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                <input
                  required
                  type="email"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  placeholder="admin.privada@qoreliving.com"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/5 pl-10 pr-3.5 text-base md:text-sm font-medium text-slate-900 dark:text-white focus:border-blue-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/40"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Contraseña Provisional *
              </label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/5 pl-10 pr-10 text-base md:text-sm font-medium text-slate-900 dark:text-white focus:border-blue-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                Se requerirá cambio obligatorio de contraseña en el primer inicio de sesión.
              </p>
            </div>

            {/* SELECCIÓN MÚLTIPLE DE CLÚSTERES */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-white/10">
              <label className="block text-xs font-bold text-slate-900 dark:text-white">
                Privadas y Manzanas Asignadas ({createForm.clusterIds.length} seleccionadas) *
              </label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Marca todas las privadas que podrá gestionar desde el selector multiclúster:
              </p>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {availableClusters.map((cluster) => {
                  const isChecked = createForm.clusterIds.includes(cluster.id);

                  return (
                    <button
                      type="button"
                      key={cluster.id}
                      onClick={() => handleToggleCreateCluster(cluster.id)}
                      className={cn(
                        'flex w-full items-center justify-between min-h-[44px] rounded-2xl border p-3 text-left transition-all cursor-pointer',
                        isChecked
                          ? 'border-blue-500 dark:border-blue-500/50 bg-blue-50/70 dark:bg-blue-500/20 shadow-xs'
                          : 'border-slate-200/80 dark:border-white/10 bg-white dark:bg-white/5 hover:border-slate-300 dark:hover:border-white/20 hover:bg-slate-50/60 dark:hover:bg-white/10'
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={cn(
                            'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                            isChecked
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 dark:border-white/20 bg-white dark:bg-white/5'
                          )}
                        >
                          {isChecked && <Check size={13} strokeWidth={3} />}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{cluster.name}</p>
                          <p className="truncate text-[10px] text-slate-400 dark:text-slate-500">
                            {cluster.developmentName}
                          </p>
                        </div>
                      </div>
                      {isChecked && (
                        <Badge className="bg-blue-600 text-[10px] font-bold text-white rounded-lg px-2 py-0.5">
                          Asignada
                        </Badge>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-100 dark:border-white/10">
              <Button
                type="button"
                variant="outline"
                disabled={createPending}
                onClick={() => setIsCreateOpen(false)}
                className="min-h-[44px] rounded-xl border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={createPending}
                className="min-h-[44px] rounded-xl bg-blue-600 font-bold text-white hover:bg-blue-700 shadow-sm"
              >
                {createPending ? (
                  <>
                    <Loader2 size={16} className="mr-2 animate-spin" />
                    Registrando...
                  </>
                ) : (
                  <>
                    <UserPlus size={16} className="mr-2" />
                    Crear Administrador
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL DE EDICIÓN DE ASIGNACIONES EXISTENTES */}
      <Dialog open={!!selectedAdmin} onOpenChange={(open) => !open && setSelectedAdmin(null)}>
        <DialogContent className="z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl sm:max-w-lg max-h-[90vh] overflow-y-auto p-6">
          <DialogHeader className="border-b border-slate-100 dark:border-white/10 pb-4">
            <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
              Asignación de Privadas
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
              Selecciona los clústeres a los que tendrá acceso{' '}
              <strong className="text-slate-800 dark:text-slate-200">{selectedAdmin?.fullName}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2 max-h-72 overflow-y-auto pr-1">
            {availableClusters.map((cluster) => {
              const isChecked = selectedClusterIds.includes(cluster.id);

              return (
                <button
                  type="button"
                  key={cluster.id}
                  onClick={() => handleToggleCluster(cluster.id)}
                  disabled={isPending}
                  className={cn(
                    'flex w-full items-center justify-between min-h-[44px] rounded-2xl border p-3 text-left transition-all cursor-pointer',
                    isChecked
                      ? 'border-blue-400 dark:border-blue-500/50 bg-blue-50/60 dark:bg-blue-500/20 shadow-xs'
                      : 'border-slate-200/80 dark:border-white/10 bg-white dark:bg-white/5 hover:border-slate-300 dark:hover:border-white/20 hover:bg-slate-50/60 dark:hover:bg-white/10'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                        isChecked
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-300 dark:border-white/20 bg-white dark:bg-white/5'
                      )}
                    >
                      {isChecked && <Check size={13} strokeWidth={3} />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{cluster.name}</p>
                      <p className="truncate text-[10px] text-slate-400 dark:text-slate-500">
                        {cluster.developmentName}
                      </p>
                    </div>
                  </div>
                  {isChecked && (
                    <Badge className="bg-blue-600 text-[10px] font-bold text-white rounded-lg px-2 py-0.5">
                      Asignado
                    </Badge>
                  )}
                </button>
              );
            })}
          </div>

          <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100 dark:border-white/10">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setSelectedAdmin(null)}
              className="min-h-[44px] rounded-xl border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={handleSaveAssignments}
              className="min-h-[44px] rounded-xl bg-blue-600 font-bold text-white hover:bg-blue-700 shadow-sm"
            >
              {isPending ? (
                <>
                  <Loader2 size={16} className="mr-2 animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <Check size={16} className="mr-2" />
                  Guardar Asignaciones ({selectedClusterIds.length})
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
