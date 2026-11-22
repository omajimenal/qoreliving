'use client';

import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Printer,
  Receipt,
  RotateCcw,
  ShieldCheck,
  User,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { QoreLogo } from '@/components/ui/qore-logo';
import type { UnitInvoice } from '@/modules/residents/actions';

interface ResidentReceiptDrawerProps {
  invoice: UnitInvoice;
  unitNumber: string;
  clusterName?: string;
  residentName?: string;
}

export function ResidentReceiptDrawer({
  invoice,
  unitNumber,
  clusterName = 'Senderos Mz 18 Lt 1',
  residentName = 'Residente Titular',
}: ResidentReceiptDrawerProps) {
  const [open, setOpen] = useState(false);
  const receiptFolio =
    invoice.receiptFolio || `REC-S18-2026-${invoice.id.slice(-4).toUpperCase()}`;

  const formattedAmount = (parseFloat(invoice.amount) || 0).toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-500/15 text-blue-700 dark:text-blue-300 hover:bg-blue-500/25 border border-blue-500/25 transition-all active:scale-95 cursor-pointer min-h-[34px]"
          title="Inspeccionar detalle y recibo en cajón lateral"
        >
          <Eye size={13} />
          <span>Detalle</span>
        </button>
      </SheetTrigger>

      <SheetContent
        side="right"
        className="w-full sm:max-w-md p-6 overflow-y-auto liquid-glass-elevated bg-white/95 dark:bg-slate-950/95 backdrop-blur-2xl border-l border-slate-200/80 dark:border-white/10 shadow-2xl flex flex-col justify-between"
      >
        <div className="space-y-6">
          <SheetHeader className="text-left space-y-2 pb-4 border-b border-slate-200/60 dark:border-white/10">
            <div className="flex items-center justify-between">
              <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/25">
                ● Pago Registrado
              </span>
              <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                {receiptFolio}
              </span>
            </div>
            <SheetTitle className="text-xl font-black text-slate-900 dark:text-white">
              Expediente de Recibo
            </SheetTitle>
            <SheetDescription className="text-xs text-slate-500 dark:text-slate-400">
              {unitNumber} · {invoice.month || invoice.concept}
            </SheetDescription>
          </SheetHeader>

          {/* TARJETA RESUMEN ESTILO RECIBO DIGITAL */}
          <div className="rounded-2xl liquid-glass border border-white/80 dark:border-white/10 p-5 space-y-4 shadow-sm bg-white/70 dark:bg-white/5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Vivienda</p>
                <p className="text-base font-black text-slate-900 dark:text-white">{unitNumber}</p>
                <p className="text-xs text-slate-500">{clusterName}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Monto Acreditado</p>
                <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                  ${formattedAmount}
                </p>
                <p className="text-[10px] text-slate-400">MXN</p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase">Concepto</span>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{invoice.concept}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase">Vencimiento</span>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{invoice.dueDate}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase">Estado</span>
                <p className="font-bold text-emerald-600 dark:text-emerald-400">Liquidado / Pagado</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase">Residente</span>
                <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{residentName}</p>
              </div>
            </div>

            {invoice.paymentMethod && (
              <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between text-xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Método Aplicado:</span>
                <span className="liquid-pill px-2 py-0.5 text-[10px] font-mono font-bold text-blue-800 dark:text-blue-300 bg-blue-500/15 border-blue-500/25">
                  {invoice.paymentMethod}
                </span>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center space-y-1">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
              <span>Verificación Digital Inmutable</span>
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Emitido y respaldado con sello criptográfico SHA-256 en la base condominal.
            </p>
          </div>
        </div>

        {/* ACCIONES AL PIE DEL CAJÓN */}
        <div className="pt-6 border-t border-slate-200/60 dark:border-white/10 space-y-2.5">
          <a
            href={`/recibos/${encodeURIComponent(receiptFolio)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 font-bold text-xs text-white shadow-md hover:from-blue-700 hover:to-indigo-700 transition-all flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
          >
            <FileText size={15} />
            <span>Abrir Recibo Oficial Completo</span>
            <ExternalLink size={13} className="opacity-70" />
          </a>

          <a
            href={`/recibos/${encodeURIComponent(receiptFolio)}?print=1`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[42px] rounded-2xl border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 font-bold text-xs text-slate-700 dark:text-slate-200 transition-all flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
          >
            <Printer size={14} />
            <span>Imprimir / Descargar PDF</span>
          </a>
        </div>
      </SheetContent>
    </Sheet>
  );
}
