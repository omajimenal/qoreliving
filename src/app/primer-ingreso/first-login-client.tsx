'use client';

import { useState } from 'react';
import { Check, Eye, EyeOff, Lock, ShieldCheck, Sparkles, X } from 'lucide-react';
import { QoreLogo } from '@/components/ui/qore-logo';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { completeFirstLoginPassword } from '@/modules/auth/actions';

interface FirstLoginClientProps {
  userDisplayName: string;
  userEmail: string;
}

export function FirstLoginClient({ userDisplayName, userEmail }: FirstLoginClientProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Reglas de validación en tiempo real
  const hasMinLength = password.length >= 8;
  const hasNumber = /\d/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const notProvisional =
    password.length > 0 &&
    !['qoreliving2026!', 'qoreliving2026', 'qoreliving'].includes(password.trim().toLowerCase());

  const isFormValid = hasMinLength && hasNumber && passwordsMatch && notProvisional;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');

    if (!isFormValid) {
      if (!hasMinLength) setError('La contraseña debe tener al menos 8 caracteres.');
      else if (!hasNumber) setError('La contraseña debe contener al menos un número.');
      else if (!notProvisional) setError('La contraseña no puede ser la provisional.');
      else if (!passwordsMatch) setError('Las contraseñas no coinciden.');
      return;
    }

    try {
      setLoading(true);
      const formData = new FormData();
      formData.append('password', password);
      formData.append('confirmPassword', confirmPassword);

      const res = await completeFirstLoginPassword(formData);

      if (!res.success) {
        setError(res.error || 'No fue posible actualizar tu contraseña.');
      } else {
        setSuccess(true);
        window.setTimeout(() => {
          window.location.href = res.redirectUrl || '/residente';
        }, 1200);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar la contraseña.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 dark:from-[#070b14] dark:via-[#070b14] dark:to-[#020408] p-4 sm:p-6 relative overflow-hidden">
      {/* Specular glows in background */}
      <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-blue-500/10 dark:bg-emerald-500/15 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-emerald-500/10 dark:bg-blue-500/15 blur-3xl pointer-events-none" />

      <div className="w-full max-w-md space-y-6 relative z-10">
        {/* LOGO SUPERIOR */}
        <div className="flex justify-center">
          <QoreLogo variant="light" size="md" layout="horizontal" />
        </div>

        {/* TARJETA PRINCIPAL LIQUID GLASS */}
        <div className="rounded-[2.5rem] liquid-glass-elevated bg-white/95 dark:bg-slate-900/90 dark:border-white/10 p-6 sm:p-8 shadow-2xl backdrop-blur-2xl">
          <div className="text-center">
            <span className="liquid-pill inline-flex items-center gap-1.5 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-sky-400 bg-blue-500/10 dark:bg-sky-500/15 border border-blue-500/20 dark:border-sky-500/25">
              <ShieldCheck size={13} />
              Primer Ingreso
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Activa tu cuenta
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Hola <span className="font-semibold text-slate-800 dark:text-slate-200">{userDisplayName}</span> ({userEmail})
            </p>
          </div>

          <div className="mt-4 rounded-2xl bg-blue-500/10 dark:bg-blue-950/40 border border-blue-500/20 dark:border-blue-500/30 p-3.5 text-center">
            <p className="text-xs font-medium text-blue-900 dark:text-blue-200 leading-relaxed">
              Por seguridad, debes definir una contraseña nueva y personal antes de continuar al sistema.
            </p>
          </div>

          {/* BANNER DE ÉXITO */}
          {success && (
            <div className="mt-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 p-4 text-center text-emerald-800 dark:text-emerald-200 animate-in fade-in">
              <p className="text-sm font-bold">¡Contraseña activada con éxito!</p>
              <p className="text-xs mt-1 text-emerald-600 dark:text-emerald-400">Redirigiendo a tu portal…</p>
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
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                Nueva Contraseña *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Escribe tu nueva contraseña"
                  className="liquid-input w-full px-3.5 py-2.5 pr-10 text-base md:text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 min-h-[44px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* CONFIRMAR CONTRASEÑA */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                Confirmar Contraseña *
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite tu nueva contraseña"
                  className="liquid-input w-full px-3.5 py-2.5 pr-10 text-base md:text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 min-h-[44px]"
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

            {/* REGLAS EN TIEMPO REAL */}
            <div className="rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] p-3.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              <p className="font-bold text-slate-700 dark:text-slate-300 text-[11px] uppercase tracking-wider mb-2">
                Requisitos de la contraseña:
              </p>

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

              <div className="flex items-center gap-2">
                {notProvisional ? (
                  <Check size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0 font-bold" />
                ) : (
                  <X size={14} className="text-slate-400 dark:text-slate-500 shrink-0" />
                )}
                <span className={notProvisional ? 'text-emerald-700 dark:text-emerald-300 font-semibold' : ''}>
                  Distinta a la clave provisional (QoreLiving2026!)
                </span>
              </div>

              {confirmPassword.length > 0 && (
                <div className="flex items-center gap-2">
                  {passwordsMatch ? (
                    <Check size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0 font-bold" />
                  ) : (
                    <X size={14} className="text-rose-500 shrink-0" />
                  )}
                  <span
                    className={
                      passwordsMatch ? 'text-emerald-700 dark:text-emerald-300 font-semibold' : 'text-rose-600 dark:text-rose-400 font-medium'
                    }
                  >
                    {passwordsMatch ? 'Las contraseñas coinciden' : 'Las contraseñas no coinciden'}
                  </span>
                </div>
              )}
            </div>

            {/* BOTÓN ENVIAR */}
            <Button
              type="submit"
              disabled={loading || success || !isFormValid}
              className="liquid-pill w-full min-h-[48px] bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-bold text-sm shadow-md transition-all active:scale-[0.99] disabled:opacity-50 mt-4 cursor-pointer"
            >
              {loading ? (
                <span>Guardando nueva contraseña…</span>
              ) : success ? (
                <span>¡Contraseña Activada!</span>
              ) : (
                <span>Guardar y Continuar</span>
              )}
            </Button>
          </form>
        </div>

        {/* PIE DE PÁGINA */}
        <p className="text-center text-xs text-slate-400 dark:text-slate-500">
          QoreLiving © {new Date().getFullYear()} · Plataforma de Gestión Residencial
        </p>
      </div>
    </div>
  );
}
