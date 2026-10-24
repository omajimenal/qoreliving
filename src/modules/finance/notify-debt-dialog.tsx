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
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 md:p-6 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg md:text-xl font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle size={20} className="text-rose-500" />
            <span>Casas con Saldo Pendiente y Cobranza Directa</span>
          </h2>
          <p className="mt-1 text-xs md:text-sm text-slate-500">
            Envía avisos de cobranza con 1-Click a los teléfonos y buzones de las viviendas con adeudo.
          </p>
        </div>
        <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 w-fit">
          {delinquentUnits.length} casas con adeudo
        </span>
      </div>

      {delinquentUnits.length === 0 ? (
        <div className="py-8 text-center text-slate-400">
          <CheckCircle2 size={32} className="mx-auto text-emerald-500 mb-1" />
          <p className="text-sm font-semibold text-slate-700">Todas las casas están al corriente</p>
          <p className="text-xs text-slate-400">No hay saldos pendientes en este clúster.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
          {delinquentUnits.map((u) => (
            <div
              key={u.id}
              className="flex items-center justify-between p-3.5 rounded-2xl border border-rose-100 bg-rose-50/30 hover:bg-rose-50/60 transition shadow-2xs"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">{u.unitNumber}</p>
                <p className="text-xs font-extrabold text-rose-700 mt-0.5">
                  ${Number(u.currentBalance).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleOpenModal(u)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 shadow-xs hover:bg-rose-600 hover:text-white hover:border-rose-600 transition active:scale-95"
              >
                <BellRing size={14} />
                <span>Notificar</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* MODAL NOTIFICAR ADEUDO DIRECTO */}
      <Dialog open={!!selectedUnit} onOpenChange={(open) => !open && setSelectedUnit(null)}>
        <DialogContent className="z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl sm:max-w-lg p-6">
          <DialogHeader className="border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <BellRing size={20} />
              </span>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900">
                  Notificar Adeudo · {selectedUnit?.unitNumber}
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  Saldo pendiente: ${Number(selectedUnit?.currentBalance || 0).toLocaleString('es-MX')} MXN
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {successInfo && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>{successInfo}</span>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 flex items-center gap-2">
              <AlertTriangle size={16} className="text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="space-y-3.5 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Título del Aviso
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mensaje de Cobranza
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 leading-relaxed"
              />
            </div>

            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500 flex items-center justify-between">
              <span>Destino de acción:</span>
              <span className="font-mono text-blue-700 font-semibold">/residente/finanzas</span>
            </div>
          </div>

          <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setSelectedUnit(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isPending || !title.trim() || !message.trim()}
              onClick={handleSendDebtNotice}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-rose-700 transition active:scale-95 disabled:opacity-50"
            >
              {isPending ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Enviando...</span>
                </>
              ) : (
                <>
                  <Send size={14} />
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
