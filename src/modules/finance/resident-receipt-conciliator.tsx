'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  Eye,
  Loader2,
  Upload,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { ConfirmReceiptResponse, UploadReceiptResponse } from '@/shared/types/receipts';

export interface ResidentInvoiceItem {
  id: string;
  concept: string;
  dueDate: string;
  amount: string;
  status: 'PAID' | 'OVERDUE' | 'PENDING' | 'UNDER_REVIEW';
  proofUrl?: string | null;
  rejectedReason?: string | null;
}

interface ResidentReceiptConciliatorProps {
  initialInvoices: ResidentInvoiceItem[];
}

type ModalStep = 'UPLOAD' | 'ANALYZING' | 'CONFIRM' | 'SUCCESS';

async function compressImageIfNeeded(file: File): Promise<File> {
  const lowerName = (file.name || '').toLowerCase();
  const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
  if (isPdf) {
    return file;
  }

  const isImageOrHeic =
    file.type.startsWith('image/') ||
    lowerName.endsWith('.heic') ||
    lowerName.endsWith('.heif') ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.webp') ||
    file.type === '';

  if (!isImageOrHeic) {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width || 1200;
      canvas.height = height || 1600;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      // Fondo blanco para evitar transparencias negras al exportar PNG/HEIC a JPEG
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          resolve(new File([blob], 'comprobante.jpg', { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.85
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export function ResidentReceiptConciliator({ initialInvoices }: ResidentReceiptConciliatorProps) {
  const router = useRouter();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [invoices, setInvoices] = useState<ResidentInvoiceItem[]>(initialInvoices);
  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<ModalStep>('UPLOAD');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [warningMessage, setWarningMessage] = useState<string>('');
  const [isSubmittingConfirm, setIsSubmittingConfirm] = useState(false);

  // Estado del comprobante analizado y campos editables
  const [receiptPath, setReceiptPath] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [chargeId, setChargeId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [bank, setBank] = useState<string>('');
  const [trackingKey, setTrackingKey] = useState<string>('');
  const [date, setDate] = useState<string>('');
  const [senderName, setSenderName] = useState<string>('');
  const [duplicateChecked, setDuplicateChecked] = useState<boolean>(true);

  const payableInvoices = invoices.filter(
    (inv) => inv.status === 'PENDING' || inv.status === 'OVERDUE'
  );

  function openConciliationModal(preselectedChargeId?: string) {
    const defaultCharge =
      preselectedChargeId || payableInvoices[0]?.id || invoices[0]?.id || '';
    const matchedInvoice = invoices.find((inv) => inv.id === defaultCharge);

    setChargeId(defaultCharge);
    setAmount(matchedInvoice ? String(Number(matchedInvoice.amount).toFixed(2)) : '');
    setBank('');
    setTrackingKey('');
    setDate(new Date().toISOString().slice(0, 10));
    setSenderName('');
    setReceiptPath('');
    setPreviewUrl(null);
    setErrorMessage('');
    setWarningMessage('');
    setStep('UPLOAD');
    setIsOpen(true);
  }

  async function handleFileSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = event.target.files?.[0];
    event.target.value = '';
    if (!rawFile) return;

    setErrorMessage('');
    setWarningMessage('');

    const file = await compressImageIfNeeded(rawFile);

    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('El archivo excede el tamaño máximo permitido de 10 MB.');
      return;
    }

    if (
      file.type.startsWith('image/') ||
      rawFile.name.toLowerCase().endsWith('.heic') ||
      rawFile.name.toLowerCase().endsWith('.heif')
    ) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }

    setStep('ANALYZING');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/payments/upload-receipt', {
        method: 'POST',
        body: formData,
      });

      const rawText = await response.text();
      let payload: UploadReceiptResponse | null = null;
      try {
        payload = JSON.parse(rawText) as UploadReceiptResponse;
      } catch {
        payload = null;
      }

      if (!payload || !response.ok || !payload.ok) {
        const message =
          payload && !payload.ok
            ? payload.message
            : response.status === 413
            ? 'La imagen es demasiado pesada. Intenta con una captura o foto más ligera.'
            : 'No fue posible procesar el archivo. Verifica el formato (JPG, PNG, WEBP o PDF).';
        setErrorMessage(message);
        setStep('UPLOAD');
        return;
      }

      const selectedInvoice = invoices.find((inv) => inv.id === chargeId) || payableInvoices[0];
      if (!chargeId && selectedInvoice) {
        setChargeId(selectedInvoice.id);
      }

      setReceiptPath(payload.receiptPath);
      setDuplicateChecked(payload.duplicateChecked);
      setWarningMessage(payload.warning ?? '');
      setAmount(
        payload.data.amount !== null
          ? payload.data.amount.toFixed(2)
          : selectedInvoice
          ? Number(selectedInvoice.amount).toFixed(2)
          : ''
      );
      setBank(payload.data.bank ?? '');
      setTrackingKey(payload.data.tracking_key ?? '');
      setDate(payload.data.date ?? new Date().toISOString().slice(0, 10));
      setSenderName(payload.data.sender_name ?? '');
      setStep('CONFIRM');
    } catch {
      setErrorMessage('Error de conexión al subir el comprobante. Verifica tu red e intenta nuevamente.');
      setStep('UPLOAD');
    }
  }

  async function handleConfirmReceipt(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');

    if (!chargeId) {
      setErrorMessage('Selecciona la cuota que deseas liquidar.');
      return;
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setErrorMessage('Ingresa un monto válido mayor a 0.');
      return;
    }

    if (trackingKey.trim().length < 4) {
      setErrorMessage('Ingresa la clave de rastreo SPEI o referencia bancaria.');
      return;
    }

    if (bank.trim().length < 2) {
      setErrorMessage('Indica el nombre del banco emisor.');
      return;
    }

    setIsSubmittingConfirm(true);
    try {
      const response = await fetch('/api/payments/confirm-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiptPath,
          tracking_key: trackingKey.trim(),
          amount: numericAmount,
          date,
          bank: bank.trim(),
          chargeId,
        }),
      });

      const payload = (await response.json()) as ConfirmReceiptResponse;

      if (!response.ok || !payload.ok) {
        setErrorMessage(
          !payload.ok ? payload.message : 'No fue posible enviar el comprobante a revisión.'
        );
        return;
      }

      // Actualizar visualmente la cuota a "En revisión por administración"
      setInvoices((current) =>
        current.map((inv) =>
          inv.id === chargeId
            ? {
                ...inv,
                status: 'UNDER_REVIEW',
                proofUrl: `/api/payments/receipt-view/${receiptPath}`,
              }
            : inv
        )
      );

      setStep('SUCCESS');
      router.refresh();
    } catch {
      setErrorMessage('Error de red al confirmar el comprobante. Intenta nuevamente.');
    } finally {
      setIsSubmittingConfirm(false);
    }
  }

  return (
    <>
      {/* TABLA DE CUOTAS DEL MANTENIMIENTO */}
      <Card className="rounded-[2.25rem] liquid-glass-elevated border border-white/80 dark:border-white/10 shadow-lg py-0 gap-0 overflow-hidden">
        <CardHeader className="p-5 sm:p-6 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-blue-500/15 border border-blue-400/30 dark:border-blue-500/30 text-blue-700 dark:text-blue-400">
                <CircleDollarSign size={20} />
              </span>
              <div>
                <CardTitle className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Cuotas del Mantenimiento
                </CardTitle>
                <CardDescription className="text-xs text-slate-500 dark:text-slate-400">
                  Historial, vencimiento y estatus de conciliación de tus cuotas.
                </CardDescription>
              </div>
            </div>
            {payableInvoices.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    openConciliationModal();
                    // En móvil, disparar de inmediato la cámara nativa si el usuario eligió este botón
                    window.setTimeout(() => cameraInputRef.current?.click(), 300);
                  }}
                  className="sm:hidden min-h-[40px] rounded-full bg-emerald-600 hover:bg-emerald-700 text-white border-0 px-3.5 text-xs font-bold shadow-xs liquid-pill active:scale-95 transition-all cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Camera size={14} />
                  <span>Tomar Foto</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openConciliationModal()}
                  className="min-h-[40px] rounded-full bg-[#00875a] hover:bg-[#00704a] text-white border-0 px-4 text-xs font-bold shadow-xs liquid-pill active:scale-95 transition-all cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Upload size={14} />
                  <span>Subir comprobante</span>
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-5 sm:p-6 pt-0">
          {invoices.some((inv) => inv.rejectedReason && (inv.status === 'PENDING' || inv.status === 'OVERDUE')) && (
            <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-300/70 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-950/40 p-4 text-xs text-amber-900 dark:text-amber-200 shadow-xs liquid-glass-subtle">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div>
                <p className="font-bold text-amber-950 dark:text-amber-200">Comprobante rechazado por administración</p>
                <p className="mt-0.5 text-amber-800 dark:text-amber-300">
                  Uno de tus comprobantes de pago fue rechazado. Revisa el motivo en la lista y puedes subir un nuevo comprobante corregido.
                </p>
              </div>
            </div>
          )}
          <div className="overflow-x-auto rounded-2xl border border-white/60 dark:border-white/10">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-slate-200/60 dark:border-white/10 bg-white/40 dark:bg-white/[0.04] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="p-3.5">Concepto</th>
                  <th className="p-3.5">Vencimiento</th>
                  <th className="p-3.5">Importe</th>
                  <th className="p-3.5">Estado</th>
                  <th className="p-3.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/80 dark:divide-white/10">
                {invoices.map((invoice) => {
                  const isPayable = invoice.status === 'PENDING' || invoice.status === 'OVERDUE';
                  return (
                    <tr className="hover:bg-white/40 dark:hover:bg-white/[0.04] transition-colors" key={invoice.id}>
                      <td className="p-3.5 font-semibold text-slate-900 dark:text-white">
                        <div>{invoice.concept}</div>
                        {invoice.rejectedReason && isPayable && (
                          <div className="mt-1.5 flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/90 dark:bg-rose-950/40 px-2.5 py-1 text-xs font-semibold text-rose-800 dark:text-rose-200">
                            <AlertTriangle size={13} className="shrink-0 text-rose-600 dark:text-rose-400" />
                            <span>Tu comprobante fue rechazado: {invoice.rejectedReason}. Puedes subir uno nuevo</span>
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 text-xs text-slate-500 dark:text-slate-400 font-medium">{invoice.dueDate}</td>
                      <td className="p-3.5 font-bold text-slate-900 dark:text-white">${invoice.amount}</td>
                      <td className="p-3.5">
                        {invoice.status === 'PAID' && (
                          <Badge
                            variant="outline"
                            className="border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold liquid-pill"
                          >
                            ● Pagada
                          </Badge>
                        )}
                        {invoice.status === 'UNDER_REVIEW' && (
                          <Badge
                            variant="outline"
                            className="border-sky-500/30 bg-sky-50/80 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 text-xs font-bold inline-flex items-center gap-1 liquid-pill"
                          >
                            <Clock size={12} />
                            En revisión por administración
                          </Badge>
                        )}
                        {invoice.status === 'OVERDUE' && (
                          <Badge
                            variant="outline"
                            className="border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 text-xs font-bold liquid-pill"
                          >
                            ● Vencida
                          </Badge>
                        )}
                        {invoice.status === 'PENDING' && (
                          <Badge
                            variant="outline"
                            className="border-amber-500/30 bg-amber-50/80 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs font-bold liquid-pill"
                          >
                            ● Pendiente
                          </Badge>
                        )}
                      </td>
                      <td className="p-3.5 text-right">
                        {isPayable && (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                openConciliationModal(invoice.id);
                                window.setTimeout(() => cameraInputRef.current?.click(), 300);
                              }}
                              className="sm:hidden inline-flex min-h-[36px] items-center gap-1 rounded-full bg-emerald-600/15 border border-emerald-500/30 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-600/25 transition-all liquid-pill active:scale-95 cursor-pointer"
                              title="Tomar foto directa del ticket bancario"
                            >
                              <Camera size={13} />
                              <span>Foto</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openConciliationModal(invoice.id)}
                              className="inline-flex min-h-[36px] sm:min-h-[38px] items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 dark:border-emerald-500/30 px-3.5 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/25 transition-all liquid-pill active:scale-95 cursor-pointer"
                            >
                              <Upload size={13} />
                              <span>Subir comprobante</span>
                            </button>
                          </div>
                        )}
                        {invoice.status === 'UNDER_REVIEW' && invoice.proofUrl && (
                          <a
                            href={invoice.proofUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition-all liquid-pill"
                          >
                            <Eye size={13} />
                            <span>Ver comprobante</span>
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {invoices.length === 0 && (
            <p className="mt-4 text-xs text-slate-400 dark:text-slate-500">No hay cuotas registradas.</p>
          )}
        </CardContent>
      </Card>

      {/* MODAL / DRAWER DE CONCILIACIÓN BANCARIA CON IA (ESTILO iOS LIQUID GLASS) */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto rounded-[2.5rem] p-6 sm:max-w-lg liquid-glass-elevated border border-white/85 dark:border-white/10 shadow-2xl backdrop-blur-3xl">
          <DialogHeader className="text-left pr-6">
            <div className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 bg-emerald-500/15 border border-emerald-400/30 dark:border-emerald-500/30 text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 w-fit mb-1">
              <span>IA Asistida</span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span>SPEI</span>
            </div>
            <DialogTitle className="text-xl font-extrabold text-slate-900 dark:text-white">
              Reportar Pago con Comprobante
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
              Sube o fotografía tu comprobante SPEI para pre-conciliar tu cuota automáticamente.
            </DialogDescription>
          </DialogHeader>

          {errorMessage && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-300/70 dark:border-rose-500/30 bg-rose-50/90 dark:bg-rose-950/40 p-3.5 text-xs text-rose-800 dark:text-rose-200 liquid-glass-subtle">
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-rose-600 dark:text-rose-400" />
              <p className="font-semibold">{errorMessage}</p>
            </div>
          )}

          {/* PASO 1: CAPTURA O SUBIDA DE IMAGEN */}
          {step === 'UPLOAD' && (
            <div className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Cuota a liquidar
                </label>
                <select
                  value={chargeId}
                  onChange={(e) => setChargeId(e.target.value)}
                  className="w-full min-h-[48px] rounded-2xl liquid-input px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none"
                >
                  {payableInvoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.concept} — ${inv.amount} ({inv.status === 'OVERDUE' ? 'Vencida' : 'Pendiente'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Input para cámara directa móvil */}
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*,.heic,.heif"
                capture="environment"
                onChange={handleFileSelected}
                className="hidden"
              />

              {/* Input para galería / archivo */}
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*,.heic,.heif,application/pdf"
                onChange={handleFileSelected}
                className="hidden"
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-emerald-500/60 dark:border-emerald-500/40 bg-emerald-500/10 dark:bg-emerald-500/15 p-4 text-center text-emerald-900 dark:text-emerald-200 transition-all hover:bg-emerald-500/20 active:scale-[0.98] liquid-pill shadow-xs cursor-pointer"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-600 text-white shadow-md shadow-emerald-600/30">
                    <Camera size={24} />
                  </span>
                  <span className="text-sm font-black">Tomar Foto del Ticket</span>
                  <span className="text-[11px] font-semibold text-emerald-800/80 dark:text-emerald-300">Cámara trasera con autoenfoque</span>
                </button>

                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-3xl border border-slate-300/80 dark:border-white/15 bg-white/70 dark:bg-white/5 p-4 text-center text-slate-800 dark:text-slate-200 transition-all hover:bg-white dark:hover:bg-white/10 active:scale-[0.98] liquid-pill shadow-xs cursor-pointer"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-200/80 dark:bg-white/10 text-slate-700 dark:text-slate-200 shadow-xs">
                    <Upload size={24} />
                  </span>
                  <span className="text-sm font-bold">Subir Captura / PDF</span>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">JPG, PNG, WEBP o PDF (máx. 10 MB)</span>
                </button>
              </div>
            </div>
          )}

          {/* PASO 2: LOADER INTERACTIVO DE IA */}
          {step === 'ANALYZING' && (
            <div className="flex flex-col items-center justify-center py-12 text-center space-y-4">
              <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-500/20 to-sky-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-400/30 dark:border-emerald-500/30 shadow-lg backdrop-blur-md">
                <Loader2 size={36} className="animate-spin text-[#00875a] dark:text-emerald-400" />
              </div>
              <div className="space-y-1.5">
                <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Analizando comprobante con IA...
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                  Extrayendo clave de rastreo SPEI, monto exacto, banco emisor y fecha de operación.
                </p>
              </div>
            </div>
          )}

          {/* PASO 3: CONFIRMACIÓN CON CAMPOS EDITABLES */}
          {step === 'CONFIRM' && (
            <form onSubmit={handleConfirmReceipt} className="space-y-4 pt-1">
              {previewUrl && (
                <div className="rounded-2xl border border-white/60 dark:border-white/10 bg-white/50 dark:bg-white/5 backdrop-blur-md p-3 text-center shadow-xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Vista previa del comprobante"
                    className="mx-auto max-h-40 rounded-xl object-contain shadow-xs"
                  />
                </div>
              )}

              {(warningMessage || !duplicateChecked) && (
                <div className="rounded-2xl border border-amber-300/70 dark:border-amber-500/30 bg-amber-50/90 dark:bg-amber-950/40 p-3.5 text-xs text-amber-900 dark:text-amber-200 liquid-glass-subtle font-medium">
                  {warningMessage ||
                    'No se detectó automáticamente la clave SPEI. Por favor verifícala y escríbela manualmente abajo.'}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Cuota a saldar *
                </label>
                <select
                  required
                  value={chargeId}
                  onChange={(e) => setChargeId(e.target.value)}
                  className="w-full min-h-[46px] rounded-2xl liquid-input px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none"
                >
                  {payableInvoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.concept} (${inv.amount})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Monto ($ MXN) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full min-h-[46px] rounded-2xl liquid-input px-3.5 py-2 text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Fecha de transferencia *
                  </label>
                  <input
                    required
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-h-[46px] rounded-2xl liquid-input px-3.5 py-2 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Banco emisor *
                  </label>
                  <input
                    required
                    type="text"
                    value={bank}
                    onChange={(e) => setBank(e.target.value)}
                    placeholder="Ej. BBVA, Banorte, STP"
                    className="w-full min-h-[46px] rounded-2xl liquid-input px-3.5 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Clave SPEI / Folio *
                  </label>
                  <input
                    required
                    type="text"
                    value={trackingKey}
                    onChange={(e) => setTrackingKey(e.target.value.toUpperCase())}
                    placeholder="Clave de rastreo o referencia"
                    className="w-full min-h-[46px] rounded-2xl liquid-input px-3.5 py-2 font-mono text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              {senderName && (
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
                  Titular detectado: <strong className="text-slate-800 dark:text-slate-200">{senderName}</strong>
                </p>
              )}

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep('UPLOAD')}
                  disabled={isSubmittingConfirm}
                  className="min-h-[46px] rounded-full border-slate-300/80 dark:border-white/10 bg-white/70 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 font-semibold text-slate-700 dark:text-slate-200 liquid-pill"
                >
                  Cambiar imagen
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmittingConfirm}
                  className="min-h-[48px] rounded-full bg-gradient-to-r from-[#00875a] to-[#00a36c] px-6 font-bold text-white shadow-md hover:opacity-95 active:scale-[0.98] liquid-pill cursor-pointer"
                >
                  {isSubmittingConfirm ? (
                    <>
                      <Loader2 size={16} className="mr-2 animate-spin" />
                      Enviando...
                    </>
                  ) : (
                    'Confirmar y Enviar a Administración'
                  )}
                </Button>
              </div>
            </form>
          )}

          {/* PASO 4: ÉXITO */}
          {step === 'SUCCESS' && (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-4">
              <span className="grid h-16 w-16 place-items-center rounded-3xl bg-emerald-500/20 border border-emerald-400/40 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300 shadow-md">
                <CheckCircle2 size={34} />
              </span>
              <div className="space-y-1.5">
                <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  Comprobante enviado a revisión
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed">
                  Tu pago ha sido pre-conciliado y la cuota ahora aparece como{' '}
                  <strong className="text-sky-700 dark:text-sky-400">En revisión por administración</strong>.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => setIsOpen(false)}
                className="min-h-[48px] w-full rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold hover:bg-slate-800 dark:hover:bg-white liquid-pill cursor-pointer"
              >
                Entendido
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
