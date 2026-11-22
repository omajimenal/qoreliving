'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Home,
  Loader2,
  RotateCcw,
  Sparkles,
  User,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { ReviewProofResponse } from '@/app/api/admin/payments/review-proof/route';

export interface ConciliationProofItem {
  proofId: string;
  status: 'PENDING_REVIEW' | 'PRE_CONCILIATED';
  amountReported: string;
  referenceFolio: string | null;
  proofFileUrl: string;
  aiBank: string | null;
  aiDate: string | null;
  aiSubmittedAt: string | null;
  invoiceId: string;
  invoiceConcept: string;
  invoiceAmount: string;
  invoiceDueDate: string;
  invoiceStatus: string;
  unitId: string;
  unitNumber: string;
  residentName: string;
  residentEmail: string;
}

const QUICK_REJECTION_REASONS = [
  'Comprobante ilegible o recortado',
  'Clave SPEI no localizada en el estado de cuenta bancario',
  'El monto transferido no coincide con el importe de la cuota',
  'El documento adjunto no corresponde a una transferencia válida',
] as const;

export function buildReceiptViewerUrl(proofFileUrl: string): string {
  const trimmed = proofFileUrl.trim();
  if (trimmed.startsWith('/api/payments/receipt-view/')) {
    return trimmed;
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `/api/payments/receipt-view/${trimmed.replace(/^\/+/, '')}`;
}

export function AdminConciliationInbox({
  initialItems,
  clusterName,
}: {
  initialItems: ConciliationProofItem[];
  clusterName: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState<ConciliationProofItem[]>(initialItems);
  const [selectedId, setSelectedId] = useState<string>(initialItems[0]?.proofId ?? '');
  const [zoom, setZoom] = useState<number>(1);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<boolean>(false);

  // Estado del diálogo de rechazo
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState<boolean>(false);
  const [rejectionReason, setRejectionReason] = useState<string>(QUICK_REJECTION_REASONS[0]);

  const activeItem = items.find((item) => item.proofId === selectedId) ?? items[0] ?? null;

  function selectProof(id: string) {
    setSelectedId(id);
    setZoom(1);
    setFeedback(null);
  }

  async function copyTrackingKey(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      // Ignorar si clipboard no está disponible
    }
  }

  async function submitReview(action: 'APPROVE' | 'REJECT', reason?: string) {
    if (!activeItem) return;
    setIsProcessing(true);
    setFeedback(null);

    try {
      const response = await fetch('/api/admin/payments/review-proof', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proofId: activeItem.proofId,
          action,
          rejectionReason: action === 'REJECT' ? reason : undefined,
        }),
      });

      const payload = (await response.json()) as ReviewProofResponse;

      if (!response.ok || !payload.ok) {
        setFeedback({
          type: 'error',
          message: !payload.ok
            ? payload.message
            : 'No fue posible procesar la revisión del comprobante.',
        });
        return;
      }

      const remaining = items.filter((item) => item.proofId !== activeItem.proofId);
      setItems(remaining);
      setSelectedId(remaining[0]?.proofId ?? '');
      setZoom(1);
      setIsRejectDialogOpen(false);
      setFeedback({
        type: 'success',
        message: payload.message,
      });
      router.refresh();
    } catch {
      setFeedback({
        type: 'error',
        message: 'Error de red al comunicarse con el servidor.',
      });
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* =========================================================================
          CABECERA LIQUID GLASS
         ========================================================================= */}
      <header className="liquid-glass-elevated rounded-[2.25rem] p-6 sm:p-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/admin/finanzas"
              className="liquid-pill inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-800 transition-all shadow-2xs"
            >
              <ArrowLeft size={13} />
              Finanzas
            </Link>
            <span className="text-xs text-slate-300 dark:text-slate-600">/</span>
            <span className="text-xs font-black uppercase tracking-[0.2em] text-blue-700 dark:text-blue-400">
              Conciliación IA
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900 dark:text-white md:text-3xl">
            Bandeja de Aprobación de Comprobantes
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-medium md:text-sm">
            {clusterName} · Valida los pagos pre-conciliados por IA y emite recibos oficiales con 1 clic.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="liquid-pill px-3.5 py-1.5 text-xs font-extrabold text-blue-800 dark:text-blue-300 bg-blue-500/15 border-blue-500/30 shadow-2xs">
            {items.length} pendiente{items.length === 1 ? '' : 's'} por revisar
          </span>
        </div>
      </header>

      {/* BANNER DE FEEDBACK LIQUID GLASS */}
      {feedback && (
        <div
          className={`liquid-glass-elevated flex items-start gap-3 rounded-2xl p-4.5 text-sm shadow-xs ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-950 dark:text-emerald-200'
              : 'border-rose-500/30 bg-rose-500/15 text-rose-950 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={19} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <AlertCircle size={19} className="mt-0.5 shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          <p className="font-extrabold">{feedback.message}</p>
        </div>
      )}

      {/* ESTADO VACÍO: TODO AL DÍA */}
      {items.length === 0 || !activeItem ? (
        <div className="liquid-glass flex flex-col items-center justify-center rounded-[2.25rem] p-10 text-center shadow-sm md:p-14">
          <span className="grid h-18 w-18 place-items-center rounded-3xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 shadow-xs">
            <CheckCircle2 size={38} strokeWidth={2} />
          </span>
          <h2 className="mt-5 text-xl font-black tracking-tight text-slate-900 dark:text-white">
            ¡Todo al día!
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed font-medium text-slate-500 dark:text-slate-400 sm:text-sm">
            No hay comprobantes bancarios pendientes por revisar en este clúster. Cuando un residente suba una transferencia SPEI aparecerá aquí lista para conciliar con asistencia de IA.
          </p>
          <Link
            href="/admin/finanzas"
            className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 dark:from-slate-800 dark:to-slate-700 px-6 py-2.5 text-xs font-extrabold text-white shadow-sm hover:from-slate-800 hover:to-slate-700 active:scale-[0.98] transition-all"
          >
            <ArrowLeft size={15} />
            Volver al Panel Financiero
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* =========================================================================
              COLUMNA DE COLA DE PENDIENTES (3/4 COLS EN DESKTOP)
             ========================================================================= */}
          <aside className="space-y-3 lg:col-span-4 xl:col-span-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Cola de revisión
              </span>
              <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-black bg-blue-500/15 text-blue-800 dark:text-blue-300 border-blue-500/25">
                {items.length}
              </span>
            </div>

            <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
              {items.map((item) => {
                const isSelected = item.proofId === activeItem.proofId;
                const amountsMatch =
                  Math.abs(Number(item.amountReported) - Number(item.invoiceAmount)) < 0.01;
                return (
                  <button
                    key={item.proofId}
                    type="button"
                    onClick={() => selectProof(item.proofId)}
                    className={`w-full text-left rounded-2xl p-4 transition-all active:scale-[0.99] ${
                      isSelected
                        ? 'liquid-glass-elevated border-2 border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 shadow-md ring-2 ring-blue-500/20'
                        : 'liquid-glass border border-white/60 dark:border-white/10 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white/80 dark:hover:bg-slate-800/60 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-slate-900 dark:text-white">
                        {item.unitNumber}
                      </span>
                      <span
                        className={`liquid-pill text-[10px] font-extrabold px-2.5 py-0.5 ${
                          amountsMatch
                            ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                            : 'border-amber-500/30 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        ${Number(item.amountReported).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                      </span>
                    </div>

                    <p className="mt-1.5 truncate text-xs font-bold text-slate-700 dark:text-slate-300">
                      {item.invoiceConcept}
                    </p>

                    <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/50 dark:border-white/10">
                      <span className="truncate font-mono font-medium text-slate-600 dark:text-slate-400">
                        {item.referenceFolio || 'Sin clave SPEI'}
                      </span>
                      <span className="liquid-pill inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 text-blue-800 dark:text-blue-300 bg-blue-500/10 border-blue-500/20 shrink-0">
                        <Sparkles size={11} className="text-blue-600 dark:text-blue-400" />
                        IA
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* =========================================================================
              PANEL DE DETALLE SPLIT-VIEW (8/9 COLS EN DESKTOP)
             ========================================================================= */}
          <div className="grid grid-cols-1 gap-6 lg:col-span-8 xl:col-span-9 lg:grid-cols-12">
            {/* LADO IZQUIERDO: VISUALIZADOR DE IMAGEN CON ZOOM */}
            <div className="liquid-glass-elevated flex flex-col overflow-hidden rounded-[2.25rem] shadow-sm lg:col-span-6 border border-white/80 dark:border-white/10">
              <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-white/10 px-5 py-3.5 bg-white/40 dark:bg-slate-800/40">
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400">
                    <FileText size={15} />
                  </span>
                  <span className="text-xs font-black text-slate-800 dark:text-slate-200">
                    Comprobante adjunto
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                    aria-label="Alejar comprobante"
                    className="grid h-8 w-8 place-items-center rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 shadow-2xs active:scale-95 transition-all"
                  >
                    <ZoomOut size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    aria-label="Restablecer zoom"
                    className="rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 px-2.5 py-1 text-[11px] font-extrabold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 shadow-2xs active:scale-95 transition-all"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                    aria-label="Acercar comprobante"
                    className="grid h-8 w-8 place-items-center rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 shadow-2xs active:scale-95 transition-all"
                  >
                    <ZoomIn size={14} />
                  </button>
                  <a
                    href={buildReceiptViewerUrl(activeItem.proofFileUrl)}
                    target="_blank"
                    rel="noreferrer"
                    title="Abrir comprobante en nueva pestaña"
                    className="ml-1 grid h-8 w-8 place-items-center rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 shadow-2xs active:scale-95 transition-all"
                  >
                    <ExternalLink size={14} />
                  </a>
                </div>
              </div>

              <div className="relative flex-1 overflow-auto bg-slate-950/90 p-4 min-h-[380px] max-h-[560px] grid place-items-center">
                {activeItem.proofFileUrl.toLowerCase().endsWith('.pdf') ? (
                  <iframe
                    src={buildReceiptViewerUrl(activeItem.proofFileUrl)}
                    title="Comprobante PDF"
                    className="h-[480px] w-full rounded-2xl bg-white shadow-xl"
                  />
                ) : (
                  <div
                    className="transition-transform duration-150 ease-out origin-top"
                    style={{ transform: `scale(${zoom})` }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={buildReceiptViewerUrl(activeItem.proofFileUrl)}
                      alt={`Comprobante de ${activeItem.unitNumber}`}
                      className="max-h-[480px] w-auto rounded-2xl object-contain shadow-2xl"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* LADO DERECHO: COMPARACIÓN IA VS CUOTA Y ACCIONES */}
            <div className="flex flex-col justify-between space-y-4 lg:col-span-6">
              <div className="space-y-4">
                {/* DATOS EXTRAÍDOS POR IA */}
                <div className="liquid-glass rounded-[2rem] p-5.5 shadow-sm border border-white/70 dark:border-white/10">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/50 dark:border-white/10">
                    <div className="liquid-pill inline-flex items-center gap-1.5 px-3 py-1 text-xs font-black text-blue-800 dark:text-blue-300 bg-blue-500/15 border-blue-500/30">
                      <Sparkles size={14} className="text-blue-600 dark:text-blue-400" />
                      Datos Extraídos por IA
                    </div>
                    {Math.abs(
                      Number(activeItem.amountReported) - Number(activeItem.invoiceAmount)
                    ) < 0.01 ? (
                      <span className="liquid-pill px-2.5 py-0.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/25">
                        Monto coincide
                      </span>
                    ) : (
                      <span className="liquid-pill px-2.5 py-0.5 text-xs font-extrabold text-amber-800 dark:text-amber-300 bg-amber-500/15 border-amber-500/25">
                        Diferencia de monto
                      </span>
                    )}
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div className="liquid-glass-subtle rounded-2xl p-3.5 border border-white/60 dark:border-white/10">
                      <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Monto transferido
                      </dt>
                      <dd className="mt-1 text-xl font-black text-slate-900 dark:text-white tracking-tight">
                        ${Number(activeItem.amountReported).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                      </dd>
                    </div>

                    <div className="liquid-glass-subtle rounded-2xl p-3.5 border border-white/60 dark:border-white/10">
                      <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Building2 size={13} className="text-slate-400 dark:text-slate-500" />
                        Banco emisor
                      </dt>
                      <dd className="mt-1 text-sm font-black text-slate-900 dark:text-white truncate">
                        {activeItem.aiBank || 'No especificado'}
                      </dd>
                    </div>

                    <div className="col-span-2 liquid-glass-subtle rounded-2xl p-3.5 border border-white/60 dark:border-white/10">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Clave de rastreo SPEI / Folio
                        </dt>
                        {activeItem.referenceFolio && (
                          <button
                            type="button"
                            onClick={() => copyTrackingKey(activeItem.referenceFolio!)}
                            className="liquid-pill inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-black text-blue-700 dark:text-blue-300 bg-blue-500/10 border-blue-500/20 hover:bg-blue-500/20 transition-all active:scale-95"
                          >
                            {copiedKey ? <Check size={12} /> : <Copy size={12} />}
                            {copiedKey ? 'Copiada' : 'Copiar'}
                          </button>
                        )}
                      </div>
                      <dd className="mt-1.5 break-all font-mono text-xs font-black text-slate-900 dark:text-white">
                        {activeItem.referenceFolio || 'Sin clave SPEI'}
                      </dd>
                    </div>

                    <div className="col-span-2 liquid-glass-subtle flex items-center justify-between rounded-2xl px-4 py-3 border border-white/60 dark:border-white/10">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Calendar size={13} className="text-slate-400 dark:text-slate-500" />
                        Fecha de transferencia
                      </span>
                      <span className="text-xs font-black text-slate-900 dark:text-white">
                        {activeItem.aiDate || 'No registrada'}
                      </span>
                    </div>
                  </dl>
                </div>

                {/* DATOS DE LA VIVIENDA Y CUOTA */}
                <div className="liquid-glass rounded-[2rem] p-5.5 shadow-sm border border-white/70 dark:border-white/10">
                  <p className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 pb-2.5 border-b border-slate-200/50 dark:border-white/10">
                    Vivienda y Cuota Asociada
                  </p>

                  <div className="mt-3.5 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1.5">
                        <Home size={14} className="text-slate-400 dark:text-slate-500" />
                        Vivienda
                      </span>
                      <span className="font-black text-slate-900 dark:text-white text-sm">
                        {activeItem.unitNumber}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1.5">
                        <User size={14} className="text-slate-400 dark:text-slate-500" />
                        Residente
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {activeItem.residentName}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-200/50 dark:border-white/10 pt-2.5">
                      <span className="text-slate-500 dark:text-slate-400 font-semibold">Concepto</span>
                      <span className="font-black text-slate-900 dark:text-white">
                        {activeItem.invoiceConcept}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400 font-semibold">Importe de la cuota</span>
                      <span className="font-black text-slate-900 dark:text-white text-sm">
                        ${Number(activeItem.invoiceAmount).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400 font-semibold">Vencimiento</span>
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        {activeItem.invoiceDueDate}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* BOTONES DE ACCIÓN (Liquid Glass Táctiles) */}
              <div className="space-y-2.5 pt-2">
                <Button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => submitReview('APPROVE')}
                  className="min-h-[52px] w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 px-5 text-sm font-black text-white shadow-md shadow-emerald-600/25 active:scale-[0.98] transition-all"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 size={18} className="mr-2 animate-spin" />
                      Procesando aprobación...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={19} className="mr-2" />
                      Aprobar con 1 Clic
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  disabled={isProcessing}
                  onClick={() => {
                    setRejectionReason(QUICK_REJECTION_REASONS[0]);
                    setIsRejectDialogOpen(true);
                  }}
                  className="min-h-[46px] w-full rounded-2xl border border-rose-300/80 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/30 text-xs font-black text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 hover:text-rose-800 dark:hover:text-rose-200 active:scale-[0.98] transition-all shadow-2xs"
                >
                  <XCircle size={16} className="mr-2" />
                  Rechazar Comprobante
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          DIÁLOGO DE MOTIVO DE RECHAZO (Liquid Glass Elevated)
         ========================================================================= */}
      <Dialog open={isRejectDialogOpen} onOpenChange={setIsRejectDialogOpen}>
        <DialogContent className="liquid-glass-elevated rounded-[2.25rem] border border-white/80 dark:border-white/10 p-6 sm:p-7 sm:max-w-md shadow-2xl">
          <DialogHeader className="border-b border-slate-200/60 dark:border-white/10 pb-3.5">
            <DialogTitle className="text-lg font-black text-slate-900 dark:text-white">
              Rechazar comprobante de {activeItem?.unitNumber}
            </DialogTitle>
            <DialogDescription className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              Selecciona o escribe el motivo. La cuota volverá a estado pendiente para que el residente pueda enviar un nuevo comprobante.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Motivos rápidos
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_REJECTION_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectionReason(preset)}
                  className={`rounded-xl border px-3.5 py-2 text-left text-xs transition-all active:scale-95 ${
                    rejectionReason === preset
                      ? 'border-rose-500 dark:border-rose-500 bg-rose-50 dark:bg-rose-950/40 font-black text-rose-800 dark:text-rose-300 shadow-2xs'
                      : 'border-slate-200/90 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 shadow-2xs'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Detalle del motivo *
              </label>
              <textarea
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Explica por qué se rechaza este comprobante..."
                className="liquid-input w-full rounded-2xl p-3.5 text-xs font-medium text-slate-900 shadow-2xs"
              />
            </div>
          </div>

          <DialogFooter className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end pt-3 border-t border-slate-200/60 dark:border-white/10">
            <Button
              type="button"
              variant="outline"
              disabled={isProcessing}
              onClick={() => setIsRejectDialogOpen(false)}
              className="min-h-[44px] rounded-2xl text-xs font-extrabold text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={isProcessing || rejectionReason.trim().length < 3}
              onClick={() => submitReview('REJECT', rejectionReason)}
              className="min-h-[44px] rounded-2xl bg-gradient-to-r from-rose-600 to-rose-700 font-black text-xs text-white hover:from-rose-700 hover:to-rose-800 shadow-md shadow-rose-600/20 active:scale-95 transition-all"
            >
              {isProcessing ? (
                <>
                  <Loader2 size={15} className="mr-2 animate-spin" />
                  Rechazando...
                </>
              ) : (
                <>
                  <RotateCcw size={15} className="mr-2" />
                  Confirmar Rechazo
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
