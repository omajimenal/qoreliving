'use client';

import { useState, useTransition } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  DollarSign,
  Loader2,
  Send,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { sendAnnouncementAction } from '@/modules/notifications/actions';

export interface FinanceUnitItem {
  id: string;
  unitNumber: string;
  currentBalance: string;
}

interface NotifyDebtDialogProps {
  clusterId: string;
  units: FinanceUnitItem[];
}

export function NotifyDebtSection({ clusterId, units }: NotifyDebtDialogProps) {
  const [selectedUnit, setSelectedUnit] = useState<FinanceUnitItem | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [isPending, startTransition] = useTransition();
  const [successInfo, setSuccessInfo] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const delinquentUnits = units.filter((u) => Number(u.currentBalance) > 0);

  function handleOpenModal(unit: FinanceUnitItem) {
    setSelectedUnit(unit);
    setSuccessInfo(null);
    setErrorMessage(null);
    const balanceFormatted = Number(unit.currentBalance).toLocaleString('es-MX', {
      minimumFractionDigits: 2,
    });
    setTitle(`Recordatorio de Pago de Cuota · ${unit.unitNumber}`);
    setMessage(
      `Estimado residente de ${unit.unitNumber}, le recordamos que presenta un saldo pendiente de $${balanceFormatted} MXN por concepto de cuotas de mantenimiento. Le invitamos a regularizar su cuenta a la brevedad para mantener la vigencia de sus servicios y amenidades activas.`
    );
  }

  function handleSendDebtNotice() {
    if (!selectedUnit) return;
    setSuccessInfo(null);
    setErrorMessage(null);

    startTransition(async () => {
      const res = await sendAnnouncementAction({
        scopeLevel: 'CLUSTER_DIRECT_UNIT',
        targetClusterId: clusterId,
        targetUnitId: selectedUnit.id,
        category: 'Cobranza',
        priority: 'HIGH',
        title,
        message,
        actionUrl: '/residente/finanzas',
        tag: `payment-reminder-${selectedUnit.id}-${Date.now()}`,
      });

      if (!res.success) {
        setErrorMessage(res.error || 'Error al enviar notificación de adeudo.');
      } else {
        setSuccessInfo(
          `Aviso enviado a ${selectedUnit.unitNumber}: ${res.recipientsCount} notificaciones en buzón y ${res.pushSentCount} alertas Web Push entregadas.`
        );
        setTimeout(() => {
          setSelectedUnit(null);
        }, 1800);
      }
    });
  }

  return (
    <section className="liquid-glass rounded-[2.25rem] p-6 md:p-8 shadow-sm space-y-5 border border-white/70 dark:border-white/10">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200/50 dark:border-white/10">
        <div>
          <h2 className="text-lg md:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25">
              <AlertTriangle size={18} />
            </span>
            <span>Casas con Saldo Pendiente y Cobranza Directa</span>
          </h2>
          <p className="mt-1 text-xs md:text-sm font-medium text-slate-500 dark:text-slate-400">
            Envía avisos de cobranza con 1-Click a los teléfonos y buzones de las viviendas con adeudo.
          </p>
        </div>
        <span className="liquid-pill px-3 py-1 text-xs font-extrabold text-rose-800 dark:text-rose-300 bg-rose-500/15 border-rose-500/30 w-fit">
          {delinquentUnits.length} casas con adeudo
        </span>
      </div>

      {delinquentUnits.length === 0 ? (
        <div className="py-8 text-center text-slate-400 dark:text-slate-500">
          <CheckCircle2 size={36} className="mx-auto text-emerald-500 mb-2" />
          <p className="text-sm font-extrabold text-slate-800 dark:text-slate-200">Todas las casas están al corriente</p>
          <p className="text-xs text-slate-400 dark:text-slate-500 font-medium mt-0.5">No hay saldos pendientes en este clúster.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
          {delinquentUnits.map((u) => (
            <div
              key={u.id}
              className="liquid-glass-subtle flex items-center justify-between p-4 rounded-2xl border border-white/60 dark:border-white/10 hover:bg-white/70 dark:hover:bg-slate-800/60 transition-all shadow-2xs"
            >
              <div>
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">{u.unitNumber}</p>
                <p className="text-xs font-black text-rose-700 dark:text-rose-400 mt-0.5">
                  ${Number(u.currentBalance).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleOpenModal(u)}
                className="liquid-pill inline-flex items-center gap-1.5 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-rose-200/80 dark:border-rose-500/30 px-3.5 py-2 text-xs font-extrabold text-rose-700 dark:text-rose-300 shadow-2xs hover:bg-rose-600 hover:text-white hover:border-rose-600 transition-all active:scale-95"
              >
                <BellRing size={14} />
                <span>Notificar</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* MODAL NOTIFICAR ADEUDO DIRECTO (Liquid Glass Elevated) */}
      <Dialog open={!!selectedUnit} onOpenChange={(open) => !open && setSelectedUnit(null)}>
        <DialogContent className="liquid-glass-elevated z-50 border border-white/80 dark:border-white/10 shadow-2xl rounded-[2.25rem] sm:max-w-lg p-6 sm:p-7">
          <DialogHeader className="border-b border-slate-200/60 dark:border-white/10 pb-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25 shadow-2xs">
                <BellRing size={22} />
              </span>
              <div>
                <DialogTitle className="text-lg font-black text-slate-900 dark:text-white">
                  Notificar Adeudo · {selectedUnit?.unitNumber}
                </DialogTitle>
                <DialogDescription className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                  Saldo pendiente acumulado: <strong className="text-rose-700 dark:text-rose-400 font-extrabold">${Number(selectedUnit?.currentBalance || 0).toLocaleString('es-MX')} MXN</strong>
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {successInfo && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/15 p-3.5 text-xs font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{successInfo}</span>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/15 p-3.5 text-xs font-bold text-rose-950 dark:text-rose-200 flex items-center gap-2">
              <AlertTriangle size={16} className="text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="space-y-4 pt-2">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5">
                Título del Aviso *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="liquid-input w-full min-h-[46px] rounded-2xl px-4 text-sm font-semibold text-slate-900 shadow-2xs"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5">
                Mensaje de Cobranza *
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="liquid-input w-full rounded-2xl p-3.5 text-sm font-medium text-slate-900 shadow-2xs leading-relaxed"
              />
            </div>

            <div className="liquid-glass-subtle rounded-2xl p-3 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between border border-white/60 dark:border-white/10">
              <span className="font-medium">Destino de acción para el residente:</span>
              <span className="font-mono text-blue-700 dark:text-blue-400 font-extrabold">/residente/finanzas</span>
            </div>
          </div>

          <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-4 border-t border-slate-200/60 dark:border-white/10">
            <button
              type="button"
              onClick={() => setSelectedUnit(null)}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-700 px-5 py-2.5 text-xs font-extrabold text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition active:scale-95"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isPending || !title.trim() || !message.trim()}
              onClick={handleSendDebtNotice}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 to-rose-700 px-5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-rose-600/20 hover:from-rose-700 hover:to-rose-800 transition active:scale-95 disabled:opacity-50"
            >
              {isPending ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Enviando...</span>
                </>
              ) : (
                <>
                  <Send size={15} />
                  <span>Enviar Notificación Directa</span>
                </>
              )}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
