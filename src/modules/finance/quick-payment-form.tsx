'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Landmark,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { recordManualPayment, type ManualPaymentInput } from './actions';

export interface QuickPaymentFormProps {
  clusterId: string;
  adminId: string;
  units: Array<{ id: string; unitNumber: string; currentBalance: string }>;
}

export type PaymentMethodOption =
  | 'TRANSFERENCIA'
  | 'EFECTIVO'
  | 'DEPOSITO'
  | 'TARJETA'
  | 'AJUSTE'
  | 'OTRO';

export function QuickPaymentForm({ clusterId, adminId, units }: QuickPaymentFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [unitId, setUnitId] = useState('');
  const [concept, setConcept] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodOption>('TRANSFERENCIA');
  const [referenceFolio, setReferenceFolio] = useState('');
  const [reason, setReason] = useState('');

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    receiptFolio?: string;
  } | null>(null);

  // Manejo de cambio de método de pago con limpieza estricta de referencia
  const handleMethodChange = (newMethod: PaymentMethodOption) => {
    setPaymentMethod(newMethod);
    // Si cambia a Efectivo o Ajuste, limpiar de inmediato el valor residual
    if (newMethod === 'EFECTIVO' || newMethod === 'AJUSTE') {
      setReferenceFolio('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    // Validación cliente según método
    const isElectronicOrBank = ['TRANSFERENCIA', 'DEPOSITO', 'TARJETA'].includes(paymentMethod);
    if (isElectronicOrBank && !referenceFolio.trim()) {
      const fieldDesc =
        paymentMethod === 'TRANSFERENCIA'
          ? 'la Clave de rastreo / Referencia SPEI'
          : paymentMethod === 'DEPOSITO'
          ? 'el Folio de comprobante / Movimiento de depósito'
          : 'el Código de autorización de la terminal';
      setFeedback({
        type: 'error',
        message: `Por favor ingresa ${fieldDesc} para continuar.`,
      });
      return;
    }

    if (!reason.trim() || reason.trim().length < 5) {
      setFeedback({
        type: 'error',
        message: 'El motivo / justificación obligatoria debe tener al menos 5 caracteres.',
      });
      return;
    }

    startTransition(async () => {
      const input: ManualPaymentInput = {
        unitId,
        clusterId,
        concept: concept.trim(),
        amount: amount.trim(),
        paymentMethod,
        referenceFolio: isElectronicOrBank ? referenceFolio.trim() : referenceFolio.trim() || undefined,
        reason: reason.trim(),
        adminId,
      };

      const result = await recordManualPayment(input);
      if (result.ok) {
        setFeedback({
          type: 'success',
          message: result.message,
          receiptFolio: result.receiptFolio,
        });
        // Limpiar formulario tras éxito
        setConcept('');
        setAmount('');
        setReferenceFolio('');
        setReason('');
        router.refresh();
      } else {
        setFeedback({
          type: 'error',
          message: result.message,
        });
      }
    });
  };

  return (
    <section className="liquid-glass-elevated rounded-[2.25rem] p-6 md:p-8 shadow-sm">
      <div className="pb-4 border-b border-slate-200/50 dark:border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg md:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <span>Registro rápido de pago</span>
            <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 border border-emerald-500/25">
              Recibo Oficial Inmediato
            </span>
          </h2>
          <p className="mt-1 text-xs md:text-sm font-medium text-slate-500 dark:text-slate-400">
            La operación actualiza la cuota, el saldo, el recibo foliado y la bitácora contable en una sola transacción atómica.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`mt-5 rounded-2xl p-4 text-xs font-semibold flex items-start gap-3 transition-all ${
            feedback.type === 'success'
              ? 'bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/30'
              : 'bg-rose-50/90 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 border border-rose-200 dark:border-rose-500/30'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle size={18} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <p>{feedback.message}</p>
            {feedback.receiptFolio && (
              <a
                href={`/recibos/${encodeURIComponent(feedback.receiptFolio)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 underline hover:text-emerald-800"
              >
                <span>Ver recibo oficial {feedback.receiptFolio}</span>
                <span aria-hidden>→</span>
              </a>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 grid gap-4.5 md:grid-cols-2">
        {/* UNIDAD / CASA */}
        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
          Unidad / Casa *
          <select
            required
            value={unitId}
            onChange={(e) => setUnitId(e.target.value)}
            className="liquid-input mt-1.5 w-full rounded-2xl p-3 text-sm text-slate-900 shadow-2xs cursor-pointer"
          >
            <option value="" disabled>
              Selecciona una casa
            </option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.unitNumber} · saldo ${unit.currentBalance}
              </option>
            ))}
          </select>
        </label>

        {/* CONCEPTO */}
        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
          Concepto *
          <input
            required
            type="text"
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            className="liquid-input mt-1.5 w-full rounded-2xl p-3 text-sm text-slate-900 shadow-2xs"
            placeholder="Cuota de mantenimiento mensual"
          />
        </label>

        {/* MONTO */}
        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
          Monto ($ MXN) *
          <input
            required
            type="text"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="liquid-input mt-1.5 w-full rounded-2xl p-3 text-sm text-slate-900 shadow-2xs font-semibold"
            placeholder="850.00"
          />
        </label>

        {/* MÉTODO DE PAGO */}
        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
          Método de pago *
          <select
            required
            value={paymentMethod}
            onChange={(e) => handleMethodChange(e.target.value as PaymentMethodOption)}
            className="liquid-input mt-1.5 w-full rounded-2xl p-3 text-sm text-slate-900 shadow-2xs font-semibold cursor-pointer"
          >
            <option value="TRANSFERENCIA">Transferencia SPEI</option>
            <option value="EFECTIVO">Efectivo en administración</option>
            <option value="DEPOSITO">Depósito en ventanilla / Practicaja</option>
            <option value="TARJETA">Tarjeta / Terminal punto de venta</option>
            <option value="AJUSTE">Ajuste / Condonación / Saldo a favor</option>
            <option value="OTRO">Otro medio</option>
          </select>
        </label>

        {/* CAMPO DINÁMICO SEGÚN MÉTODO DE PAGO */}
        <div className="md:col-span-2">
          {paymentMethod === 'EFECTIVO' ? (
            /* AVISO DISCRETO PAGO EN EFECTIVO */
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200/80 dark:border-emerald-500/20 bg-emerald-50/80 dark:bg-emerald-500/10 p-4 text-xs text-emerald-800 dark:text-emerald-300 transition-all animate-in fade-in duration-200">
              <Banknote size={20} className="shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
              <div>
                <p className="font-bold text-emerald-900 dark:text-emerald-200">
                  Pago en efectivo en administración
                </p>
                <p className="mt-0.5 leading-relaxed text-emerald-700 dark:text-emerald-300">
                  Se registrará como ingreso directo en caja sin requerir folio bancario. El recibo oficial foliado se emitirá automáticamente con firma digital.
                </p>
              </div>
            </div>
          ) : paymentMethod === 'AJUSTE' ? (
            /* AVISO DISCRETO AJUSTE / CONDONACIÓN */
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200/80 dark:border-amber-500/20 bg-amber-50/80 dark:bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300 transition-all animate-in fade-in duration-200">
              <ShieldCheck size={20} className="shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div>
                <p className="font-bold text-amber-900 dark:text-amber-200">
                  Ajuste contable o condonación
                </p>
                <p className="mt-0.5 leading-relaxed text-amber-700 dark:text-amber-300">
                  No se requiere folio bancario. El texto ingresado en <span className="font-semibold">&quot;Motivo / Justificación obligatoria&quot;</span> servirá como único respaldo auditor inmutable para esta condonación o ajuste de saldo.
                </p>
              </div>
            </div>
          ) : paymentMethod === 'TRANSFERENCIA' ? (
            /* TRANSFERENCIA SPEI (REQUERIDO) */
            <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 animate-in fade-in duration-200">
              Clave de rastreo / Referencia SPEI *
              <input
                required
                type="text"
                value={referenceFolio}
                onChange={(e) => setReferenceFolio(e.target.value)}
                maxLength={100}
                placeholder="Ej. SPEI 8392193 o clave de rastreo"
                className="liquid-input mt-1.5 w-full rounded-2xl p-3 text-sm text-slate-900 shadow-2xs font-mono"
              />
              <span className="mt-1 block text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Identificador de la transferencia interbancaria para conciliación y trazabilidad.
              </span>
            </label>
          ) : paymentMethod === 'DEPOSITO' ? (
            /* DEPÓSITO EN VENTANILLA / PRACTICAJA (REQUERIDO) */
            <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 animate-in fade-in duration-200">
              Folio de comprobante / Movimiento *
              <input
                required
                type="text"
                value={referenceFolio}
                onChange={(e) => setReferenceFolio(e.target.value)}
                maxLength={100}
                placeholder="Ej. Folio de ticket bancario 048291"
                className="liquid-input mt-1.5 w-full rounded-2xl p-3 text-sm text-slate-900 shadow-2xs font-mono"
              />
              <span className="mt-1 block text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Número de folio o transacción impreso en la ficha de depósito o cajero practicaja.
              </span>
            </label>
          ) : paymentMethod === 'TARJETA' ? (
            /* TARJETA / TERMINAL PUNTO DE VENTA (REQUERIDO) */
            <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 animate-in fade-in duration-200">
              Código de autorización *
              <input
                required
                type="text"
                value={referenceFolio}
                onChange={(e) => setReferenceFolio(e.target.value)}
                maxLength={100}
                placeholder="Ej. Aut. 948210 (últimos 4 dígitos)"
                className="liquid-input mt-1.5 w-full rounded-2xl p-3 text-sm text-slate-900 shadow-2xs font-mono"
              />
              <span className="mt-1 block text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Código de aprobación emitido por la terminal punto de venta bancaria.
              </span>
            </label>
          ) : (
            /* OTRO MEDIO (OPCIONAL) */
            <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 animate-in fade-in duration-200">
              Referencia / Folio de comprobante <span className="font-normal text-slate-400">(opcional)</span>
              <input
                type="text"
                value={referenceFolio}
                onChange={(e) => setReferenceFolio(e.target.value)}
                maxLength={100}
                placeholder="Ej. Referencia o folio de pago"
                className="liquid-input mt-1.5 w-full rounded-2xl p-3 text-sm text-slate-900 shadow-2xs font-mono"
              />
            </label>
          )}
        </div>

        {/* MOTIVO / JUSTIFICACIÓN */}
        <label className="text-xs font-extrabold text-slate-700 dark:text-slate-300 md:col-span-2">
          Motivo / Justificación obligatoria *
          <textarea
            required
            minLength={5}
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="liquid-input mt-1.5 w-full rounded-2xl p-3 text-sm text-slate-900 shadow-2xs leading-relaxed"
            placeholder="Describe el contexto del cobro, persona que pagó o motivo del ajuste manual."
          />
        </label>

        {/* BOTÓN DE ACCIÓN */}
        <button
          type="submit"
          disabled={isPending}
          className="min-h-[48px] rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 px-6 py-3 font-extrabold text-sm text-white shadow-md shadow-emerald-600/20 hover:from-emerald-700 hover:to-teal-800 md:col-span-2 transition active:scale-[0.98] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Registrando pago y emitiendo recibo...</span>
            </>
          ) : (
            <>
              <CheckCircle2 size={16} />
              <span>Registrar Pago y Emitir Recibo Oficial</span>
            </>
          )}
        </button>
      </form>
    </section>
  );
}
