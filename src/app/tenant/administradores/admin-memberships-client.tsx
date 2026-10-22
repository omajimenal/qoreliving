'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Check,
  CheckCircle2,
  FolderSync,
  Layers,
  Loader2,
  PlusCircle,
  Search,
  Shield,
  UserCheck,
  Users,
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
} from '@/modules/tenancy/admin-actions';
import { cn } from '@/lib/utils';

export function AdminMembershipsClient({
  initialAdministrators,
  availableClusters,
}: {
  initialAdministrators: AdminUserItem[];
  availableClusters: AvailableClusterItem[];
}) {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAdmin, setSelectedAdmin] = useState<AdminUserItem | null>(null);
  const [selectedClusterIds, setSelectedClusterIds] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const filteredAdmins = initialAdministrators.filter(
    (admin) =>
      admin.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      admin.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      admin.role.toLowerCase().includes(searchTerm.toLowerCase())
  );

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

  const handleSaveAssignments = () => {
    if (!selectedAdmin) return;

    startTransition(async () => {
      try {
        const res = await syncAdminClusterMembershipsAction(
          selectedAdmin.id,
          selectedClusterIds,
          selectedAdmin.role
        );
        setFeedback({ type: 'success', message: res.message });
        setTimeout(() => {
          setSelectedAdmin(null);
          router.refresh();
        }, 1200);
      } catch (err: any) {
        setFeedback({
          type: 'error',
          message: err.message || 'Error al guardar asignaciones.',
        });
      }
    });
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'LOCAL_ADMIN':
        return 'Administrador Local';
      case 'CLUBHOUSE_STAFF':
        return 'Staff Casa Club';
      case 'SECURITY_GUARD':
        return 'Seguridad / Caseta';
      case 'TENANT_ADMIN':
        return 'Tenant Admin';
      case 'SUPERUSER':
        return 'Superusuario';
      default:
        return role;
    }
  };

  return (
    <div className="space-y-6">
      {/* TARJETA SUPERIOR RESUMEN & BÚSQUEDA */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
          <input
            type="text"
            placeholder="Buscar por nombre, correo o rol..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full min-h-[44px] rounded-2xl border border-slate-200/80 bg-white/80 pl-10 pr-4 text-sm text-slate-800 placeholder:text-slate-400 shadow-sm backdrop-blur-xl focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="min-h-[38px] rounded-xl border-slate-200/80 bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm"
          >
            <Users size={14} className="mr-1.5 text-blue-600" />
            {initialAdministrators.length} Administradores
          </Badge>
          <Badge
            variant="outline"
            className="min-h-[38px] rounded-xl border-slate-200/80 bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm"
          >
            <Building2 size={14} className="mr-1.5 text-emerald-600" />
            {availableClusters.length} Privadas registradas
          </Badge>
        </div>
      </div>

      {/* LISTA DE ADMINISTRADORES */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredAdmins.map((admin) => {
          const assignedClusters = availableClusters.filter((c) =>
            admin.assignedClusterIds.includes(c.id)
          );

          return (
            <Card
              key={admin.id}
              className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:border-slate-300 hover:shadow-md"
            >
              <div className="space-y-4">
                {/* CABECERA USUARIO */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 font-bold text-blue-700">
                      {admin.fullName.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-slate-900 leading-tight">
                        {admin.fullName}
                      </h3>
                      <p className="truncate text-xs text-slate-500">{admin.email}</p>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className="shrink-0 rounded-xl border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-700"
                  >
                    {getRoleLabel(admin.role)}
                  </Badge>
                </div>

                {/* CLÚSTERES ASIGNADOS */}
                <div className="space-y-2 pt-1 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold uppercase tracking-wider text-[10px] text-slate-400">
                      Privadas / Manzanas a cargo ({assignedClusters.length})
                    </span>
                  </div>

                  {assignedClusters.length === 0 ? (
                    <p className="text-xs italic text-amber-600">
                      Sin privadas asignadas. El usuario no puede alternar clústeres.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {assignedClusters.map((cluster) => (
                        <span
                          key={cluster.id}
                          className="inline-flex items-center gap-1 rounded-xl border border-blue-100 bg-blue-50/70 px-2.5 py-1 text-xs font-semibold text-blue-700"
                        >
                          <Building2 size={11} className="text-blue-500" />
                          {cluster.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* ACCIÓN DE ASIGNACIÓN */}
              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  {assignedClusters.length > 1
                    ? '⚡ Administración multiclúster activa'
                    : assignedClusters.length === 1
                    ? 'Clúster único'
                    : 'Sin acceso'}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleOpenAssignModal(admin)}
                  className="min-h-[44px] rounded-xl border-slate-200/80 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-slate-900 shadow-xs"
                >
                  <Layers size={14} className="mr-1.5 text-blue-600" />
                  Gestionar Privadas
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {filteredAdmins.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/60 p-12 text-center">
          <Users size={32} className="text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700">No se encontraron administradores</p>
          <p className="text-xs text-slate-400">Prueba con otro término de búsqueda.</p>
        </div>
      )}

      {/* MODAL DE ASIGNACIÓN MULTICLÚSTER */}
      <Dialog open={Boolean(selectedAdmin)} onOpenChange={(open) => !open && setSelectedAdmin(null)}>
        <DialogContent className="max-w-lg rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <FolderSync className="text-blue-600" size={20} />
              Asignación Multiclúster
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Selecciona una o más privadas/manzanas para{' '}
              <strong className="text-slate-700">{selectedAdmin?.fullName}</strong>. El
              administrador podrá alternar entre ellas desde el selector superior de su panel.
            </DialogDescription>
          </DialogHeader>

          {feedback && (
            <div
              className={cn(
                'flex items-center gap-2 rounded-2xl p-3 text-xs font-medium',
                feedback.type === 'success'
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border border-rose-200 bg-rose-50 text-rose-800'
              )}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
              ) : (
                <Shield size={16} className="shrink-0 text-rose-600" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="space-y-2 py-2 max-h-[300px] overflow-y-auto pr-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Privadas Disponibles ({availableClusters.length})
            </p>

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
                      ? 'border-blue-400 bg-blue-50/60 shadow-xs'
                      : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                        isChecked
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-300 bg-white'
                      )}
                    >
                      {isChecked && <Check size={13} strokeWidth={3} />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">{cluster.name}</p>
                      <p className="truncate text-[10px] text-slate-400">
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

          <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setSelectedAdmin(null)}
              className="min-h-[44px] rounded-xl border-slate-200 text-slate-600"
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
