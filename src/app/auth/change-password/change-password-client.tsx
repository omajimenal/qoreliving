'use client';

import { useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
  Loader2,
} from 'lucide-react';
import { QoreLogo } from '@/components/ui/qore-logo';
import { Button } from '@/components/ui/button';
import { updateRequiredPasswordAction } from '@/modules/auth/change-password-action';

interface ChangePasswordClientProps {
  userDisplayName: string;
  userEmail: string;
}

export function ChangePasswordClient({
  userDisplayName,
  userEmail,
}: ChangePasswordClientProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Validaciones en tiempo real
  const hasMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const isFormValid =
    hasMinLength &&
    hasUppercase &&
    hasNumber &&
    hasSpecialChar &&
    passwordsMatch;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');

    if (!isFormValid) {
      if (!hasMinLength) {
        setError('La nueva contraseña debe tener al menos 8 caracteres.');
      } else if (!hasUppercase) {
        setError('La contraseña debe incluir al menos una letra mayúscula.');
      } else if (!hasNumber) {
        setError('La contraseña debe incluir al menos un número.');
      } else if (!hasSpecialChar) {
        setError('La contraseña debe incluir al menos un carácter especial.');
      } else if (!passwordsMatch) {
        setError('Las contraseñas no coinciden.');
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await updateRequiredPasswordAction(password);

      if (!res.success) {
        setError(res.error || 'No fue posible actualizar la contraseña.');
      } else {
        setSuccess(true);
        window.setTimeout(() => {
          window.location.href = res.redirectUrl || '/dashboard';
        }, 1200);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Ocurrió un error inesperado al guardar la contraseña.'
      );
    } finally {
      // Patrón defensivo: siempre desbloquear el botón si no está en proceso de redirección exitosa
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900/95 dark:bg-[#070b14] p-4 sm:p-6 relative overflow-hidden">
      {/* Luces difuminadas de fondo con identidad Qore Living */}
      <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />

      <div className="w-full max-w-md space-y-6 relative z-10">
        {/* LOGO SUPERIOR */}
        <div className="flex justify-center">
          <QoreLogo variant="light" size="md" layout="horizontal" />
        </div>

        {/* TARJETA PRINCIPAL LIQUID GLASS */}
        <div className="rounded-[2.5rem] liquid-glass-elevated bg-white/95 dark:bg-slate-900/90 dark:border-white/10 p-6 sm:p-8 shadow-2xl backdrop-blur-2xl">
          <div className="text-center">
            <span className="liquid-pill inline-flex items-center gap-1.5 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 bg-amber-500/10 dark:bg-amber-500/20 border border-amber-500/20 dark:border-amber-500/30">
              <ShieldAlert size={13} className="text-amber-600 dark:text-amber-400" />
              Seguridad de Cuenta
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Actualización obligatoria de credenciales
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Por seguridad, tu cuenta requiere establecer una nueva contraseña personal antes de continuar.
            </p>
          </div>

          <div className="mt-4 rounded-2xl bg-slate-100/70 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 p-3 text-center">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
              Usuario: <span className="font-bold text-slate-900 dark:text-white">{userDisplayName}</span>{' '}
              <span className="text-slate-500 dark:text-slate-400">({userEmail})</span>
            </p>
          </div>

          {/* BANNER DE ÉXITO */}
          {success && (
            <div className="mt-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 p-4 text-center text-emerald-800 dark:text-emerald-200 animate-in fade-in">
              <div className="flex items-center justify-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <p className="text-sm font-bold">¡Contraseña establecida con éxito!</p>
              </div>
              <p className="text-xs mt-1 text-emerald-600 dark:text-emerald-400">Redirigiendo a tu consola…</p>
            </div>
          )}

          {/* BANNER DE ERROR */}
          {error && (
            <div className="mt-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 p-3.5 text-xs font-semibold text-rose-700 dark:text-rose-200 animate-in fade-in">
              {error}
            </div>
          )}

          {/* FORMULARIO */}
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* NUEVA CONTRASEÑA */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Nueva Contraseña <span className="text-rose-500">*</span>
              </label>
              <div className="relative flex items-center">
                <div className="absolute left-3.5 text-slate-400 dark:text-slate-500 pointer-events-none">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres, mayúscula y símbolo"
                  className="liquid-input w-full pl-11 pr-11 py-3 text-base md:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 min-h-[44px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  className="absolute right-2 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus:outline-none rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* CONFIRMAR CONTRASEÑA */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Confirmar Nueva Contraseña <span className="text-rose-500">*</span>
              </label>
              <div className="relative flex items-center">
                <div className="absolute left-3.5 text-slate-400 dark:text-slate-500 pointer-events-none">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  type={showConfirm ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite tu nueva contraseña"
                  className="liquid-input w-full pl-11 pr-11 py-3 text-base md:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 min-h-[44px]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  aria-label={showConfirm ? 'Ocultar confirmación' : 'Ver confirmación'}
                  className="absolute right-2 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus:outline-none rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center transition-colors"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* VALIDACIONES EN TIEMPO REAL */}
            <div className="rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50/90 dark:bg-white/[0.03] p-3.5 space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <p className="font-bold text-slate-700 dark:text-slate-300 text-[11px] uppercase tracking-wider mb-1">
                Requisitos de seguridad:
              </p>

              {/* Mínimo 8 caracteres */}
              <div className="flex items-center gap-2">
                {hasMinLength ? (
                  <Check size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0 font-bold" />
                ) : (
                  <X size={14} className="text-slate-400 dark:text-slate-500 shrink-0" />
                )}
                <span className={hasMinLength ? 'text-emerald-700 dark:text-emerald-300 font-semibold' : ''}>
                  Mínimo 8 caracteres
                </span>
              </div>

              {/* Al menos una mayúscula */}
              <div className="flex items-center gap-2">
                {hasUppercase ? (
                  <Check size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0 font-bold" />
                ) : (
                  <X size={14} className="text-slate-400 dark:text-slate-500 shrink-0" />
                )}
                <span className={hasUppercase ? 'text-emerald-700 dark:text-emerald-300 font-semibold' : ''}>
                  Al menos una letra mayúscula (A-Z)
                </span>
              </div>

              {/* Al menos un número */}
              <div className="flex items-center gap-2">
                {hasNumber ? (
                  <Check size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0 font-bold" />
                ) : (
                  <X size={14} className="text-slate-400 dark:text-slate-500 shrink-0" />
                )}
                <span className={hasNumber ? 'text-emerald-700 dark:text-emerald-300 font-semibold' : ''}>
                  Al menos un número (0-9)
                </span>
              </div>

              {/* Al menos un carácter especial */}
              <div className="flex items-center gap-2">
                {hasSpecialChar ? (
                  <Check size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0 font-bold" />
                ) : (
                  <X size={14} className="text-slate-400 dark:text-slate-500 shrink-0" />
                )}
                <span className={hasSpecialChar ? 'text-emerald-700 dark:text-emerald-300 font-semibold' : ''}>
                  Al menos un carácter especial (!@#$%*.)
                </span>
              </div>

              {/* Coincidencia de contraseñas */}
              {confirmPassword.length > 0 && (
                <div className="flex items-center gap-2 pt-1 border-t border-slate-200/60 dark:border-white/10">
                  {passwordsMatch ? (
                    <Check size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0 font-bold" />
                  ) : (
                    <X size={14} className="text-rose-500 shrink-0" />
                  )}
                  <span
                    className={
                      passwordsMatch
                        ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'text-rose-600 dark:text-rose-400 font-medium'
                    }
                  >
                    {passwordsMatch ? 'Las contraseñas coinciden' : 'Las contraseñas no coinciden'}
                  </span>
                </div>
              )}
            </div>

            {/* BOTÓN DE ENVÍO CON CONTROL DE ESTADO */}
            <Button
              type="submit"
              disabled={isSubmitting || success || !isFormValid}
              className="liquid-pill w-full min-h-[48px] bg-[#00875a] hover:bg-[#00734c] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold text-sm shadow-md transition-all active:scale-[0.99] disabled:opacity-50 mt-4 cursor-pointer flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Estableciendo contraseña…</span>
                </>
              ) : success ? (
                <span>¡Contraseña Actualizada!</span>
              ) : (
                <span>Establecer Contraseña y Continuar</span>
              )}
            </Button>
          </form>
        </div>

        {/* PIE DE PÁGINA */}
        <footer className="text-center text-xs text-slate-400 dark:text-slate-500 select-none">
          <p>
            Qore Living © 2026 · Desarrollado por{' '}
            <span className="font-bold text-[#0066cc] dark:text-sky-400">OJIAL Consulting</span>
          </p>
        </footer>
      </div>
    </div>
  );
}
