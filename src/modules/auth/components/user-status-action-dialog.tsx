'use client';

import { useState, useTransition } from 'react';
import {
  Ban,
  CheckCircle2,
  Loader2,
  Power,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { canManageUserLifecycle } from '../hierarchy';
import { toggleUserStatusAction } from '@/modules/admin/user-lifecycle-actions';
import { cn } from '@/lib/utils';

interface UserStatusActionDialogProps {
  targetUserId: string;
  targetUserName: string;
  targetUserEmail?: string;
  targetUserRole: string;
  targetIsActive?: boolean;
  clusterId: string;
  currentUserRole: string;
  currentUserClusterId?: string;
  showStatusBadge?: boolean;
  triggerSize?: 'default' | 'sm' | 'lg' | 'icon';
  triggerVariant?: 'outline' | 'default' | 'ghost' | 'secondary' | 'destructive';
  triggerClassName?: string;
}

export function UserStatusActionDialog({
  targetUserId,
  targetUserName,
  targetUserEmail,
  targetUserRole,
  targetIsActive = true,
  clusterId,
  currentUserRole,
  currentUserClusterId,
  showStatusBadge = true,
  triggerSize = 'sm',
  triggerVariant = 'outline',
  triggerClassName = '',
}: UserStatusActionDialogProps) {
  const isAuthorized = canManageUserLifecycle(
    currentUserRole,
    targetUserRole,
    currentUserClusterId,
    clusterId
  );

  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isDeactivating = targetIsActive; // Si está activo, la acción será desactivar; si no, reactivar

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) {
      setTimeout(() => {
        setError(null);
        setSuccessMessage(null);
      }, 200);
    }
  };

  const handleConfirmAction = () => {
    setError(null);
    startTransition(async () => {
      const result = await toggleUserStatusAction(targetUserId, clusterId, !isDeactivating);

      if (result.success) {
        setSuccessMessage(result.message || 'Operación completada exitosamente.');
        setTimeout(() => {
          setIsOpen(false);
        }, 1200);
      } else {
        setError(result.error || 'Ocurrió un error al actualizar el estado del usuario.');
      }
    });
  };

  return (
    <div className="inline-flex items-center gap-1.5">
      {/* BADGE DE ESTATUS INACTIVO */}
      {showStatusBadge && !targetIsActive && (
        <Badge
          variant="outline"
          className="border-rose-200/80 bg-rose-50/80 text-rose-700 font-semibold text-[11px] px-2.5 py-0.5 rounded-full"
        >
          Inactivo
        </Badge>
      )}

      {/* ACCIÓN SUJETA A JERARQUÍA ESTRICTA */}
      {isAuthorized && (
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
          <DialogTrigger asChild>
            <Button
              type="button"
              variant={triggerVariant}
              size={triggerSize}
              className={cn(
                'min-h-[38px] gap-1.5 rounded-xl text-xs font-semibold transition-colors',
                isDeactivating
                  ? 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-rose-300 dark:hover:border-rose-500/30 hover:bg-rose-50/70 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300'
                  : 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 hover:text-emerald-900 dark:hover:text-emerald-200',
                triggerClassName
              )}
            >
              {isDeactivating ? (
                <>
                  <Power size={13} className="text-rose-600 shrink-0" />
                  <span>Desactivar Cuenta</span>
                </>
              ) : (
                <>
                  <UserCheck size={14} className="text-emerald-600 shrink-0" />
                  <span>Reactivar Cuenta</span>
                </>
              )}
            </Button>
          </DialogTrigger>

          <DialogContent className="z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-2xl rounded-2xl sm:max-w-md p-6 text-slate-900 dark:text-slate-100">
            <DialogHeader className="border-b border-slate-100 dark:border-white/10 pb-4 text-left">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl shrink-0 border ${
                    isDeactivating
                      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200/60 dark:border-rose-500/30'
                      : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-500/30'
                  }`}
                >
                  {isDeactivating ? <ShieldAlert size={22} /> : <UserCheck size={22} />}
                </span>
                <div>
                  <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
                    {isDeactivating ? 'Desactivar Cuenta de Usuario' : 'Reactivar Cuenta de Usuario'}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {isDeactivating
                      ? 'Baja controlada con integridad referencial (soft-delete).'
                      : 'Restablecimiento de acceso operativo al sistema.'}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-4 py-3">
              {error && (
                <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/40 p-3.5 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                  <ShieldAlert size={16} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {successMessage && (
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              {/* FICHA DEL USUARIO */}
              <div className="rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/60 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Usuario / Habitante:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{targetUserName}</span>
                </div>
                {targetUserEmail && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Correo:</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[220px]">
                      {targetUserEmail}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Rol subordinado:</span>
                  <Badge variant="outline" className="text-[11px] font-semibold bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300">
                    {targetUserRole}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">Estado actual:</span>
                  <span
                    className={`font-bold text-xs ${
                      targetIsActive ? 'text-emerald-600' : 'text-slate-500'
                    }`}
                  >
                    {targetIsActive ? '● Cuenta Activa' : '○ Cuenta Inactiva'}
                  </span>
                </div>
              </div>

              {/* MENSAJE EXPLICATIVO */}
              <div
                className={`rounded-2xl border p-3.5 text-xs space-y-2 ${
                  isDeactivating
                    ? 'border-rose-200/80 bg-rose-50/80 text-rose-900'
                    : 'border-emerald-200/80 bg-emerald-50/80 text-emerald-900'
                }`}
              >
                <p className="font-bold">
                  {isDeactivating ? 'Advertencia previa:' : 'Impacto de la reactivación:'}
                </p>
                {isDeactivating ? (
                  <p className="text-[12px] leading-relaxed font-medium">
                    El usuario perderá acceso inmediato a la plataforma y a sus carnets QR de caseta, pero su historial de pagos y recibos se mantendrán intactos.
                  </p>
                ) : (
                  <ul className="list-disc list-inside space-y-1 text-[11px] leading-relaxed">
                    <li>El usuario podrá volver a ingresar a su portal residencial con sus credenciales.</li>
                    <li>Se restauran sus permisos y carnet QR de acceso vehicular y peatonal.</li>
                  </ul>
                )}
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsOpen(false)}
                disabled={isPending}
                className="min-h-[44px] rounded-xl text-slate-500 hover:text-slate-900"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={handleConfirmAction}
                disabled={isPending || Boolean(successMessage)}
                className={`min-h-[44px] rounded-xl text-white font-bold text-xs shadow-md px-5 gap-2 ${
                  isDeactivating
                    ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'
                    : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                }`}
              >
                {isPending ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Procesando solicitud…</span>
                  </>
                ) : isDeactivating ? (
                  <>
                    <Ban size={15} />
                    <span>Confirmar Desactivación</span>
                  </>
                ) : (
                  <>
                    <UserCheck size={15} />
                    <span>Confirmar Reactivación</span>
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
