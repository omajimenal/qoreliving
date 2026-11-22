'use client';

import { useState, useTransition } from 'react';
import { Award, CheckCircle2, Loader2, ShieldCheck, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { updateResidentCommitteeStatusAction } from './committee-actions';
import type { CommitteeRole } from '@/shared/db/schema';

interface ResidentCommitteeCardProps {
  targetUserId: string;
  clusterId: string;
  residentName: string;
  initialCommitteeRole?: CommitteeRole;
  initialCanHostEvents?: boolean;
}

export function ResidentCommitteeCard({
  targetUserId,
  clusterId,
  residentName,
  initialCommitteeRole = 'NONE',
  initialCanHostEvents = false,
}: ResidentCommitteeCardProps) {
  const [committeeRole, setCommitteeRole] = useState<CommitteeRole>(initialCommitteeRole);
  const [canHostEvents, setCanHostEvents] = useState<boolean>(initialCanHostEvents);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const isPresident = committeeRole === 'PRESIDENTE';

  const handleRoleChange = (newRole: CommitteeRole) => {
    setCommitteeRole(newRole);
    // Si se designa Presidente, sugerir o activar facultades extraordinarias por defecto
    if (newRole === 'PRESIDENTE' && !canHostEvents) {
      setCanHostEvents(true);
    }
  };

  const handleSave = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await updateResidentCommitteeStatusAction(targetUserId, clusterId, {
        committeeRole,
        canHostEvents,
      });

      if (res.success) {
        setFeedback({
          type: 'success',
          message: 'Cargos y facultades directivas actualizados correctamente.',
        });
        setTimeout(() => setFeedback(null), 4000);
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'Ocurrió un error al actualizar el cargo.',
        });
      }
    });
  };

  return (
    <Card className="rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-6 shadow-sm">
      <CardHeader className="p-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-transparent dark:border-emerald-500/20">
              <ShieldCheck size={20} />
            </span>
            <Badge
              variant="outline"
              className={
                committeeRole !== 'NONE'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 font-semibold'
                  : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-400 font-medium'
              }
            >
              {committeeRole === 'PRESIDENTE'
                ? 'Presidente'
                : committeeRole === 'SECRETARIO'
                ? 'Secretario'
                : committeeRole === 'TESORERO'
                ? 'Tesorero'
                : committeeRole === 'VOCAL'
                ? 'Vocal'
                : 'Residente Estándar'}
            </Badge>
          </div>
        </div>
        <CardTitle className="mt-4 text-xl text-slate-900 dark:text-white">
          Cargos de Comité y Delegación
        </CardTitle>
        <CardDescription className="text-slate-500 dark:text-slate-400">
          Asigna funciones de Mesa Directiva a <strong className="text-slate-700 dark:text-slate-200">{residentName}</strong> y habilita facultades comunitarias.
        </CardDescription>
      </CardHeader>

      <CardContent className="p-0 mt-5 space-y-4">
        {/* SELECTOR DE CARGO */}
        <div className="space-y-1.5">
          <label
            htmlFor="committee-role-select"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Cargo en Mesa Directiva / Comité
          </label>
          <select
            id="committee-role-select"
            value={committeeRole}
            onChange={(e) => handleRoleChange(e.target.value as CommitteeRole)}
            disabled={isPending}
            className="w-full min-h-[44px] rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-800/90 px-3.5 py-2 text-sm text-slate-800 dark:text-white shadow-xs outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:dark:bg-slate-800/50"
          >
            <option value="NONE">Sin cargo (Residente Estándar)</option>
            <option value="PRESIDENTE">Presidente de Comité</option>
            <option value="SECRETARIO">Secretario</option>
            <option value="TESORERO">Tesorero</option>
            <option value="VOCAL">Vocal</option>
          </select>
        </div>

        {/* SWITCH TOGGLE: EVENTOS EXTRAORDINARIOS */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-slate-800/50 p-4 transition-colors">
          <label className="flex items-start justify-between gap-4 cursor-pointer">
            <div className="space-y-1">
              <span className="text-sm font-semibold text-slate-900 dark:text-white block">
                Habilitar eventos extraordinarios entre semana y comunicados
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Permite solicitar amenidades en días de asamblea (lunes a viernes) y emitir avisos comunales directos a la privada.
              </p>
            </div>

            {/* SWITCH TOGGLE ERGONÓMICO CON MIN-H 44PX */}
            <div className="relative inline-flex items-center min-h-[44px] shrink-0">
              <input
                type="checkbox"
                checked={canHostEvents}
                onChange={(e) => setCanHostEvents(e.target.checked)}
                disabled={isPending}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[11px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00875a]"></div>
            </div>
          </label>
        </div>

        {/* FEEDBACK STATUS */}
        {feedback && (
          <div
            className={`flex items-center gap-2 rounded-2xl p-3 text-xs font-semibold ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/30'
                : 'bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-200/80 dark:border-rose-500/30'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* BOTÓN GUARDAR */}
        <div className="flex justify-end pt-1">
          <Button
            type="button"
            onClick={handleSave}
            disabled={isPending}
            className="min-h-[44px] rounded-2xl bg-[#00875a] hover:bg-[#00734c] text-white px-5 text-sm font-semibold shadow-sm transition-all"
          >
            {isPending ? (
              <>
                <Loader2 size={16} className="mr-2 animate-spin" />
                Guardando...
              </>
            ) : (
              'Guardar Cambios'
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
