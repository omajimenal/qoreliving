'use client';

import { useState, useTransition } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  User,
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
import { canResetUserPassword } from '../hierarchy';
import { resetSubordinatePasswordAction } from '@/modules/admin/user-lifecycle-actions';

interface ResetPasswordDialogProps {
  targetUserId: string;
  targetUserName: string;
  targetUserEmail?: string;
  targetUserRole: string;
  clusterId: string;
  currentUserRole: string;
  currentUserClusterId?: string;
  triggerVariant?: 'outline' | 'default' | 'ghost' | 'secondary' | 'destructive';
  triggerSize?: 'default' | 'sm' | 'lg' | 'icon';
  triggerClassName?: string;
  triggerLabel?: string;
}

export function ResetPasswordDialog({
  targetUserId,
  targetUserName,
  targetUserEmail,
  targetUserRole,
  clusterId,
  currentUserRole,
  currentUserClusterId,
  triggerVariant = 'outline',
  triggerSize = 'sm',
  triggerClassName = '',
  triggerLabel = 'Restablecer Acceso',
}: ResetPasswordDialogProps) {
  // 1. Verificación estricta de jerarquía: solo se renderiza si el actor puede resetear al destino
  const isAuthorized = canResetUserPassword(
    currentUserRole,
    targetUserRole,
    currentUserClusterId,
    clusterId
  );

  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isAuthorized) {
    return null;
  }

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) {
      // Limpiar estado al cerrar
      setTimeout(() => {
        setError(null);
        setTempPassword(null);
        setCopied(false);
      }, 200);
    }
  };

  const handleConfirmReset = () => {
    setError(null);
    startTransition(async () => {
      const result = await resetSubordinatePasswordAction(targetUserId, clusterId);
      if (result.success && result.tempPassword) {
        setTempPassword(result.tempPassword);
      } else {
        setError(result.error || 'No fue posible restablecer la contraseña.');
      }
    });
  };

  const handleCopy = async () => {
    if (!tempPassword) return;
    try {
      await navigator.clipboard.writeText(tempPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback si clipboard API falla
      const el = document.createElement('textarea');
      el.value = tempPassword;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={triggerVariant}
          size={triggerSize}
          className={`min-h-[40px] gap-2 rounded-xl border-slate-200 text-xs font-semibold text-slate-700 hover:border-amber-400 hover:bg-amber-50/60 hover:text-amber-900 transition-colors ${triggerClassName}`}
        >
          <KeyRound size={14} className="text-amber-600 shrink-0" />
          <span>{triggerLabel}</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl sm:max-w-md p-6">
        {!tempPassword ? (
          /* PASO 1: CONFIRMACIÓN PREVIA */
          <>
            <DialogHeader className="border-b border-slate-100 pb-4 text-left">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200/60 shrink-0">
                  <KeyRound size={22} />
                </span>
                <div>
                  <DialogTitle className="text-lg font-bold text-slate-900">
                    Restablecer Contraseña
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500 mt-0.5">
                    Generación de clave provisional y desbloqueo subordinado.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-4 py-3">
              {error && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 flex items-start gap-2">
                  <ShieldAlert size={16} className="text-rose-600 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* FICHA DEL USUARIO */}
              <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">Usuario / Habitante:</span>
                  <span className="font-bold text-slate-900">{targetUserName}</span>
                </div>
                {targetUserEmail && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium">Correo:</span>
                    <span className="font-semibold text-slate-700 truncate max-w-[220px]">
                      {targetUserEmail}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">Rol subordinado:</span>
                  <Badge variant="outline" className="text-[11px] font-semibold bg-white border-slate-200 text-slate-700">
                    {targetUserRole}
                  </Badge>
                </div>
              </div>

              {/* AVISO INFORMATIVO */}
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-xs text-amber-900 space-y-1">
                <p className="font-bold text-amber-800">¿Qué ocurrirá al continuar?</p>
                <p className="text-amber-800/90 leading-relaxed text-[11px]">
                  Se generará una contraseña provisional de 4 dígitos (formato <code>Qore-XXXX</code>). Al ingresar por primera vez con esta clave, el sistema le exigirá al usuario definir su contraseña personal obligatoriamente.
                </p>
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
                onClick={handleConfirmReset}
                disabled={isPending}
                className="min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-md shadow-amber-600/20 px-5 gap-2"
              >
                {isPending ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Generando clave…</span>
                  </>
                ) : (
                  <>
                    <KeyRound size={15} />
                    <span>Confirmar y Restablecer</span>
                  </>
                )}
              </Button>
            </DialogFooter>
          </>
        ) : (
          /* PASO 2: CONTRASEÑA TEMPORAL GENERADA */
          <>
            <DialogHeader className="border-b border-slate-100 pb-4 text-left">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200/60 shrink-0">
                  <ShieldCheck size={22} />
                </span>
                <div>
                  <DialogTitle className="text-lg font-bold text-slate-900">
                    Contraseña Restablecida
                  </DialogTitle>
                  <DialogDescription className="text-xs text-emerald-700 font-semibold mt-0.5">
                    Clave provisional generada con éxito
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-4 py-4 text-center">
              <p className="text-xs text-slate-600">
                Entrega la siguiente contraseña temporal a{' '}
                <span className="font-bold text-slate-800">{targetUserName}</span>:
              </p>

              {/* CAJA DE CONTRASEÑA DESTACADA */}
              <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-4 shadow-inner">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-emerald-800 mb-1">
                  Contraseña Temporal
                </span>
                <span className="font-mono text-3xl font-extrabold tracking-widest text-emerald-950 select-all">
                  {tempPassword}
                </span>
              </div>

              {/* BOTÓN COPIAR */}
              <Button
                type="button"
                onClick={handleCopy}
                className={`w-full min-h-[44px] rounded-xl font-bold text-xs gap-2 transition-all ${
                  copied
                    ? 'bg-emerald-700 text-white shadow-md'
                    : 'bg-slate-900 hover:bg-slate-800 text-white shadow-sm'
                }`}
              >
                {copied ? (
                  <>
                    <Check size={16} />
                    <span>¡Credencial copiada al portapapeles!</span>
                  </>
                ) : (
                  <>
                    <Copy size={16} />
                    <span>Copiar credencial</span>
                  </>
                )}
              </Button>

              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 text-left">
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  ✓ La cuenta ahora tiene la bandera de <strong>cambio obligatorio activo</strong>. En cuanto el usuario inicie sesión, será redirigido inmediatamente a la pantalla de definición de su nueva contraseña personal.
                </p>
              </div>
            </div>

            <DialogFooter className="pt-2 border-t border-slate-100">
              <Button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-full min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs"
              >
                Finalizar y Cerrar
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
