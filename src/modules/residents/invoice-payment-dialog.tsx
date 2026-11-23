'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, DollarSign, FileText, Loader2, RotateCcw, AlertTriangle } from 'lucide-react';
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
import { payInvoiceAction, revertInvoicePaymentAction, type UnitInvoice } from './actions';

export function InvoicePaymentDialog({
  invoice,
  unitId,
  unitNumber,
}: {
  invoice: UnitInvoice;
  unitId: string;
  unitNumber: string;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const router = useRouter();

  const [paymentMethod, setPaymentMethod] = useState<
    'TRANSFERENCIA' | 'EFECTIVO' | 'TARJETA' | 'DEPOSITO' | 'AJUSTE' | 'OTRO'
  >('TRANSFERENCIA');
  const [referenceFolio, setReferenceFolio] = useState('');
  const [notes, setNotes] = useState('');

  const isPaid = invoice.status === 'PAID';
  const receiptFolio = invoice.receiptFolio || `REC-MZ18LT1-2026-${invoice.id.slice(-4).toUpperCase()}`;

  const handleMethodChange = (
    method: 'TRANSFERENCIA' | 'EFECTIVO' | 'TARJETA' | 'DEPOSITO' | 'AJUSTE' | 'OTRO'
  ) => {
    setPaymentMethod(method);
    if (method === 'EFECTIVO' || method === 'AJUSTE') {
      setReferenceFolio('');
    }
  };

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const isElectronicOrBank = ['TRANSFERENCIA', 'DEPOSITO', 'TARJETA'].includes(paymentMethod);
    if (isElectronicOrBank && !referenceFolio.trim()) {
      const fieldDesc =
        paymentMethod === 'TRANSFERENCIA'
          ? 'la Clave de rastreo / Referencia SPEI'
          : paymentMethod === 'DEPOSITO'
          ? 'el Folio de comprobante / Movimiento de depósito'
          : 'el Código de autorización de la terminal';
      setFeedback({ type: 'error', message: `Por favor ingresa ${fieldDesc} para continuar.` });
      return;
    }

    startTransition(async () => {
      const result = await payInvoiceAction({
        unitId,
        invoiceId: invoice.id,
        paymentMethod,
        referenceFolio: isElectronicOrBank ? referenceFolio.trim() : referenceFolio.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      if (result.ok) {
        setFeedback({ type: 'success', message: result.message });
        setTimeout(() => {
          setOpen(false);
          router.refresh();
        }, 1100);
      } else {
        setFeedback({ type: 'error', message: result.message });
      }
    });
  };

  const handleRevert = () => {
    if (!confirm('¿Estás seguro de revertir este pago a estado pendiente?')) return;
    setFeedback(null);

    startTransition(async () => {
      const result = await revertInvoicePaymentAction({
        unitId,
        invoiceId: invoice.id,
      });

      if (result.ok) {
        setFeedback({ type: 'success', message: result.message });
        setTimeout(() => {
          setOpen(false);
          router.refresh();
        }, 900);
      } else {
        setFeedback({ type: 'error', message: result.message });
      }
    });
  };

  // VISTA PARA CUOTAS EN ESTADO PAGADO:
  if (isPaid) {
    return (
      <div className="flex items-center justify-end gap-2 min-w-[140px]">
        <a
          href={`/recibos/${encodeURIComponent(receiptFolio)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-500/30 shadow-xs active:scale-95 transition-all cursor-pointer min-h-[36px]"
          title="Ver o descargar comprobante oficial foliado en PDF"
        >
          <FileText size={14} className="text-emerald-600 dark:text-emerald-400" />
          <span>Ver Recibo</span>
        </a>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-[36px] w-[36px] shrink-0 p-0 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              title="Detalles y reversión de pago"
            >
              <RotateCcw size={14} />
              <span className="sr-only">Detalles y reversión de pago</span>
            </Button>
          </DialogTrigger>

          <DialogContent className="max-w-md rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <DialogHeader className="text-left">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-500/30">
                  <Check size={22} />
                </span>
                <div>
                  <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
                    Comprobante de Pago
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                    {unitNumber} · {invoice.month || invoice.concept}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {feedback && (
              <div
                className={`rounded-2xl p-4 text-xs font-medium ${
                  feedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/30'
                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-500/30'
                }`}
              >
                {feedback.message}
              </div>
            )}

            <div className="space-y-4 py-2">
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/30 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Estado del cobro</span>
                  <Badge variant="outline" className="border-emerald-200 dark:border-emerald-500/30 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 font-semibold text-xs">
                    PAGADO
                  </Badge>
                </div>

                <div>
                  <p className="text-xs text-slate-400 dark:text-slate-500">Folio oficial de recibo</p>
                  <p className="text-sm font-mono font-bold text-slate-900 dark:text-white">
                    {receiptFolio}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-emerald-100 dark:border-emerald-900/40 text-xs text-slate-600 dark:text-slate-300">
                  <span>Fecha de liquidación:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{invoice.paidAt || invoice.dueDate}</span>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>Método registrado:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{invoice.paymentMethod || 'TRANSFERENCIA'}</span>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-emerald-100 dark:border-emerald-900/40">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Monto cubierto</span>
                  <span className="text-base font-extrabold text-emerald-700 dark:text-emerald-400">${invoice.amount} MXN</span>
                </div>
              </div>

              {/* Botón directo para Ver / Descargar Recibo Foliado en PDF */}
              <a
                href={`/recibos/${encodeURIComponent(receiptFolio)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-[#00875a] text-white hover:bg-[#00734c] shadow-xs active:scale-95 transition-all cursor-pointer min-h-[40px]"
              >
                <FileText size={15} />
                <span>Ver / Descargar Recibo Oficial (PDF)</span>
              </a>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/10">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRevert}
                  disabled={isPending}
                  className="min-h-[40px] gap-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300"
                >
                  <RotateCcw size={14} />
                  <span>Revertir pago</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                  className="min-h-[40px] rounded-xl border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cerrar
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // VISTA PARA CUOTAS PENDIENTES / VENCIDAS (REGISTRAR PAGO):
  return (
    <div className="flex items-center justify-end gap-2 min-w-[140px]">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="default"
            size="sm"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00875a] text-white hover:bg-[#00734c] shadow-xs active:scale-95 transition-all cursor-pointer min-h-[36px]"
          >
            <DollarSign size={14} />
            <span>Registrar Pago</span>
          </Button>
        </DialogTrigger>

      <DialogContent className="max-w-md rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-6 shadow-2xl">
        <DialogHeader className="text-left">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border border-blue-200/80 dark:border-blue-500/30">
              <DollarSign size={22} />
            </span>
            <div>
              <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
                Registrar Pago de Cuota
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                {unitNumber} · {invoice.month || invoice.concept}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {feedback && (
          <div
            className={`rounded-2xl p-4 text-xs font-medium ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/30'
                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-500/30'
            }`}
          >
            {feedback.message}
          </div>
        )}

        <form onSubmit={handlePay} className="space-y-4 py-2">
          <div className="rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/40 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400 dark:text-slate-500">Concepto a liquidar</p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{invoice.concept}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-400 dark:text-slate-500">Monto</p>
                <p className="text-base font-extrabold text-blue-700 dark:text-blue-400">${invoice.amount} MXN</p>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              Vence el <span className="font-semibold text-slate-700 dark:text-slate-300">{invoice.dueDate}</span>
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Forma o método de pago *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'TRANSFERENCIA', label: 'Transferencia SPEI' },
                { id: 'EFECTIVO', label: 'Efectivo en administración' },
                { id: 'DEPOSITO', label: 'Depósito / Practicaja' },
                { id: 'TARJETA', label: 'Tarjeta / Terminal' },
                { id: 'AJUSTE', label: 'Ajuste / Condonación' },
                { id: 'OTRO', label: 'Otro medio' },
              ].map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleMethodChange(id as any)}
                  className={`min-h-[42px] rounded-2xl border px-2.5 py-1 text-xs font-semibold transition cursor-pointer text-center truncate ${
                    paymentMethod === id
                      ? 'border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-750'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Campo dinámico según método de pago */}
          <div>
            {paymentMethod === 'EFECTIVO' ? (
              <div className="rounded-xl border border-emerald-200/70 dark:border-emerald-500/20 bg-emerald-50/80 dark:bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                <span className="font-semibold">Pago en efectivo:</span> se registrará ingreso directo en caja sin requerir folio bancario.
              </div>
            ) : paymentMethod === 'AJUSTE' ? (
              <div className="rounded-xl border border-amber-200/70 dark:border-amber-500/20 bg-amber-50/80 dark:bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                <span className="font-semibold">Ajuste / Condonación:</span> la justificación en &quot;Nota&quot; respaldará este movimiento para auditoría contable.
              </div>
            ) : paymentMethod === 'TRANSFERENCIA' ? (
              <div className="space-y-1.5 animate-in fade-in duration-200">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Clave de rastreo / Referencia SPEI *
                </label>
                <input
                  required
                  type="text"
                  value={referenceFolio}
                  onChange={(e) => setReferenceFolio(e.target.value)}
                  placeholder="Ej. SPEI 8392193 o clave de rastreo"
                  className="flex min-h-[44px] w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-sm text-slate-900 dark:text-white shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/30 font-mono"
                />
              </div>
            ) : paymentMethod === 'DEPOSITO' ? (
              <div className="space-y-1.5 animate-in fade-in duration-200">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Folio de comprobante / Movimiento *
                </label>
                <input
                  required
                  type="text"
                  value={referenceFolio}
                  onChange={(e) => setReferenceFolio(e.target.value)}
                  placeholder="Ej. Folio de ticket bancario 048291"
                  className="flex min-h-[44px] w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-sm text-slate-900 dark:text-white shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/30 font-mono"
                />
              </div>
            ) : paymentMethod === 'TARJETA' ? (
              <div className="space-y-1.5 animate-in fade-in duration-200">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Código de autorización *
                </label>
                <input
                  required
                  type="text"
                  value={referenceFolio}
                  onChange={(e) => setReferenceFolio(e.target.value)}
                  placeholder="Ej. Aut. 948210 (últimos 4 dígitos)"
                  className="flex min-h-[44px] w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-sm text-slate-900 dark:text-white shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/30 font-mono"
                />
              </div>
            ) : (
              <div className="space-y-1.5 animate-in fade-in duration-200">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Referencia / Folio bancario <span className="font-normal text-slate-400 dark:text-slate-500">(opcional)</span>
                </label>
                <input
                  type="text"
                  value={referenceFolio}
                  onChange={(e) => setReferenceFolio(e.target.value)}
                  placeholder="Ej. Referencia o folio de pago"
                  className="flex min-h-[44px] w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-sm text-slate-900 dark:text-white shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/30 font-mono"
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Nota o justificación <span className="font-normal text-slate-400 dark:text-slate-500">(opcional)</span>
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Recibido en efectivo en caseta o comprobante verificado"
              className="flex min-h-[44px] w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-sm text-slate-900 dark:text-white shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/30"
            />
          </div>

          <DialogFooter className="mt-4 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={isPending}
              className="min-h-[44px] rounded-2xl text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              Cancelar
            </Button>

            <Button
              type="submit"
              disabled={isPending}
              className="min-h-[44px] rounded-2xl bg-[#00875a] px-5 text-xs font-semibold text-white shadow-xs hover:bg-[#00734c]"
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Registrando...
                </>
              ) : (
                <>
                  <Check className="mr-2 h-4 w-4" /> Confirmar y Emitir Recibo
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <div className="h-[36px] w-[36px] shrink-0" aria-hidden="true" />
  </div>
  );
}
