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

  const [paymentMethod, setPaymentMethod] = useState<'TRANSFERENCIA' | 'EFECTIVO' | 'TARJETA' | 'OTRO'>('TRANSFERENCIA');
  const [referenceFolio, setReferenceFolio] = useState('');
  const [notes, setNotes] = useState('');

  const isPaid = invoice.status === 'PAID';
  const receiptFolio = invoice.receiptFolio || `REC-MZ18LT1-2026-${invoice.id.slice(-4).toUpperCase()}`;

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const result = await payInvoiceAction({
        unitId,
        invoiceId: invoice.id,
        paymentMethod,
        referenceFolio: referenceFolio.trim() || undefined,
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
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/80 shadow-xs active:scale-95 transition-all cursor-pointer min-h-[36px]"
          title="Ver o descargar comprobante oficial foliado en PDF"
        >
          <FileText size={14} className="text-emerald-600" />
          <span>Ver Recibo</span>
        </a>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-[36px] w-[36px] shrink-0 p-0 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              title="Detalles y reversión de pago"
            >
              <RotateCcw size={14} />
              <span className="sr-only">Detalles y reversión de pago</span>
            </Button>
          </DialogTrigger>

          <DialogContent className="max-w-md rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl">
            <DialogHeader className="text-left">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <Check size={22} />
                </span>
                <div>
                  <DialogTitle className="text-lg font-bold text-slate-900">
                    Comprobante de Pago
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500">
                    {unitNumber} · {invoice.month || invoice.concept}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {feedback && (
              <div
                className={`rounded-2xl p-4 text-xs font-medium ${
                  feedback.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {feedback.message}
              </div>
            )}

            <div className="space-y-4 py-2">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Estado del cobro</span>
                  <Badge variant="outline" className="border-emerald-200 bg-white text-emerald-700 font-semibold text-xs">
                    PAGADO
                  </Badge>
                </div>

                <div>
                  <p className="text-xs text-slate-400">Folio oficial de recibo</p>
                  <p className="text-sm font-mono font-bold text-slate-900">
                    {receiptFolio}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-emerald-100 text-xs text-slate-600">
                  <span>Fecha de liquidación:</span>
                  <span className="font-semibold text-slate-900">{invoice.paidAt || invoice.dueDate}</span>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Método registrado:</span>
                  <span className="font-semibold text-slate-900">{invoice.paymentMethod || 'TRANSFERENCIA'}</span>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-emerald-100">
                  <span className="text-xs font-medium text-slate-500">Monto cubierto</span>
                  <span className="text-base font-extrabold text-emerald-700">${invoice.amount} MXN</span>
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

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRevert}
                  disabled={isPending}
                  className="min-h-[40px] gap-1.5 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  <RotateCcw size={14} />
                  <span>Revertir pago</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                  className="min-h-[40px] rounded-xl border-slate-200 text-xs font-semibold"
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

      <DialogContent className="max-w-md rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl">
        <DialogHeader className="text-left">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-700">
              <DollarSign size={22} />
            </span>
            <div>
              <DialogTitle className="text-lg font-bold text-slate-900">
                Registrar Pago de Cuota
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                {unitNumber} · {invoice.month || invoice.concept}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {feedback && (
          <div
            className={`rounded-2xl p-4 text-xs font-medium ${
              feedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {feedback.message}
          </div>
        )}

        <form onSubmit={handlePay} className="space-y-4 py-2">
          <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">Concepto a liquidar</p>
                <p className="text-sm font-bold text-slate-900">{invoice.concept}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-400">Monto</p>
                <p className="text-base font-extrabold text-blue-700">${invoice.amount} MXN</p>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Vence el <span className="font-semibold text-slate-700">{invoice.dueDate}</span>
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Forma o método de pago *</label>
            <div className="grid grid-cols-2 gap-2">
              {(['TRANSFERENCIA', 'EFECTIVO', 'TARJETA', 'OTRO'] as const).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`min-h-[44px] rounded-2xl border px-3 text-xs font-semibold transition cursor-pointer text-center ${
                    paymentMethod === method
                      ? 'border-blue-600 bg-blue-50/70 text-blue-700 shadow-xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Folio o referencia bancaria <span className="font-normal text-slate-400">(opcional)</span>
            </label>
            <input
              type="text"
              value={referenceFolio}
              onChange={(e) => setReferenceFolio(e.target.value)}
              placeholder="Ej. SPEI-9847192 o Número de autorización"
              className="flex min-h-[44px] w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Nota o justificación <span className="font-normal text-slate-400">(opcional)</span>
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Recibido en efectivo en caseta o comprobante verificado"
              className="flex min-h-[44px] w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <DialogFooter className="mt-4 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={isPending}
              className="min-h-[44px] rounded-2xl text-xs text-slate-500"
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
