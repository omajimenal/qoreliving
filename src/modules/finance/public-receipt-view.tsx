'use client';

import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  Printer,
  QrCode,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { QoreLogo } from '@/components/ui/qore-logo';

export type ReceiptData = {
  receiptFolio: string;
  amountPaid: string;
  verificationHash: string;
  concept: string;
  dueDate: string;
  paymentMethod: string;
  referenceFolio?: string | null;
  issuedAt: string;
  unitNumber: string;
  clusterName: string;
  developmentName: string;
  locationCity: string;
  locationState: string;
  tenantTradeName: string;
  tenantLegalName: string;
  tenantTaxId: string;
  adminName: string;
  residentName: string;
  issuerName?: string;
  businessName?: string;
  rfc?: string;
  contactEmail?: string;
  contactPhone?: string;
  issuerAddress?: string;
};

export function PublicReceiptView({ receipt }: { receipt: ReceiptData }) {
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);

  const hashSuffix = receipt.verificationHash
    ? `?h=${encodeURIComponent(receipt.verificationHash)}`
    : '';
  const receiptUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/recibos/${encodeURIComponent(receipt.receiptFolio)}${hashSuffix}`
      : `https://app.qoreliving.xyz/recibos/${encodeURIComponent(receipt.receiptFolio)}${hashSuffix}`;

  const copyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(receiptUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleShare = async () => {
    const shareData = {
      title: `Recibo Oficial ${receipt.receiptFolio} - QoreLiving`,
      text: `Comprobante de pago oficial acreditado para ${receipt.unitNumber} (${receipt.clusterName}) por un monto de $${Number(receipt.amountPaid).toFixed(2)} MXN. Puedes consultarlo aquí:`,
      url: receiptUrl,
    };

    if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    // Fallback copia al portapapeles
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(receiptUrl);
      setShared(true);
      setTimeout(() => setShared(false), 2500);
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const search = new URLSearchParams(window.location.search);
      if (search.get('print') === '1' || search.get('print') === 'true' || search.get('download') === '1') {
        const timer = setTimeout(() => {
          window.print();
        }, 500);
        return () => clearTimeout(timer);
      }
    }
  }, []);

  const formattedAmount = Number(receipt.amountPaid).toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  // Jerarquía territorial y datos de emisor
  const razonSocial = receipt.businessName || receipt.tenantLegalName || receipt.tenantTradeName || 'SADASI S.A. de C.V.';
  const rfc = receipt.rfc || receipt.tenantTaxId;
  const administracion =
    receipt.issuerName ||
    (receipt.clusterName
      ? (receipt.clusterName.toLowerCase().startsWith('administración')
        ? receipt.clusterName
        : `Administración ${receipt.clusterName}`)
      : 'Administración Condominal');
  const ubicacion =
    receipt.issuerAddress ||
    (receipt.developmentName && receipt.locationState
      ? `${receipt.developmentName}, ${receipt.locationState}`
      : `${receipt.locationCity || 'Tecámac'}, ${receipt.locationState || 'Estado de México'}`);

  const unitTitle = receipt.unitNumber.toLowerCase().startsWith('casa')
    ? receipt.unitNumber
    : `Casa ${receipt.unitNumber}`;

  const clusterTitle = receipt.clusterName.toLowerCase().startsWith('privada')
    ? receipt.clusterName
    : `Privada ${receipt.clusterName}`;

  const subtextoTerritorial = `${clusterTitle} · ${receipt.developmentName || receipt.locationCity}`;

  return (
    <div className="min-h-screen bg-slate-100/70 dark:bg-slate-950 p-4 font-sans text-slate-900 dark:text-slate-100 print:bg-white print:text-slate-900 print:p-0">
      {/* Barra de Acciones Superior (Oculta al Imprimir) */}
      <div className="mx-auto mb-6 flex max-w-3xl items-center justify-between gap-4 liquid-glass rounded-2xl p-4 print:hidden">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <ShieldCheck size={18} className="text-emerald-600 dark:text-emerald-400" />
          <span>Comprobante Digital Oficial Validado</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleShare}
            className="liquid-pill h-10 border-blue-500/30 bg-blue-500/15 text-xs font-bold text-blue-800 dark:text-blue-300 hover:bg-blue-500/25 cursor-pointer"
          >
            {shared ? (
              <>
                <CheckCircle2 size={14} className="mr-1.5 text-blue-600 dark:text-blue-400" />
                ¡Enlace Copiado!
              </>
            ) : (
              <>
                <Share2 size={14} className="mr-1.5" />
                Compartir Recibo
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={copyLink}
            className="liquid-pill h-10 border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10"
          >
            {copied ? (
              <>
                <CheckCircle2 size={14} className="mr-1.5 text-emerald-600 dark:text-emerald-400" />
                Copiado
              </>
            ) : (
              <>
                <Copy size={14} className="mr-1.5 text-slate-500 dark:text-slate-400" />
                Copiar Enlace
              </>
            )}
          </Button>

          <Button
            type="button"
            onClick={handlePrint}
            className="liquid-pill h-10 bg-[#00875a] px-5 text-xs font-semibold text-white shadow-sm hover:bg-[#00734c] active:scale-95 transition-all cursor-pointer"
          >
            <Printer size={15} className="mr-1.5" />
            Descargar / Imprimir Recibo
          </Button>
        </div>
      </div>

      {/* Recibo Oficial - Tarjeta Printable (Estilo Documento Formal Liquid Glass) */}
      <div className="mx-auto max-w-3xl overflow-hidden rounded-[2.5rem] liquid-glass-elevated bg-white/95 dark:bg-slate-900/90 p-8 shadow-md print:max-w-none print:rounded-none print:border-none print:p-6 print:shadow-none print:bg-white print:text-slate-900">
        {/* Cabecera del Documento */}
        <div className="flex flex-wrap items-start justify-between gap-6 border-b border-slate-200 dark:border-white/10 pb-6 print:border-slate-200">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <QoreLogo
                variant="dark"
                layout="horizontal"
                className="h-14 max-h-[56px] w-auto dark:hidden print:block print:h-14 print:max-h-[56px]"
              />
              <QoreLogo
                variant="light"
                layout="horizontal"
                className="h-14 max-h-[56px] w-auto hidden dark:block print:hidden"
              />
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 print:text-slate-600 space-y-1">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Razón Social</p>
                <p className="font-bold text-slate-900 dark:text-white print:text-slate-900 text-sm leading-tight">{razonSocial}</p>
                {rfc && (
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 print:text-slate-500 font-medium">RFC: {rfc}</p>
                )}
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Administración</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200 print:text-slate-800 leading-tight">{administracion}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Ubicación</p>
                <p className="text-slate-600 dark:text-slate-300 print:text-slate-600 leading-tight">{ubicacion}</p>
              </div>
              {(receipt.contactEmail || receipt.contactPhone) && (
                <p className="text-slate-500 dark:text-slate-400 print:text-slate-500 pt-0.5 text-[11px]">
                  Contacto: {receipt.contactEmail} {receipt.contactPhone ? `· Tel: ${receipt.contactPhone}` : ''}
                </p>
              )}
            </div>
          </div>

          <div className="text-right">
            <span className="liquid-pill inline-block border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-1 text-xs font-bold text-emerald-800 dark:text-emerald-300 print:text-emerald-800">
              ✓ PAGO ACREDITADO
            </span>
            <p className="mt-3 text-xs uppercase tracking-wider text-slate-400 font-semibold">
              Folio de Recibo
            </p>
            <p className="font-mono text-base font-bold text-slate-900 dark:text-white print:text-slate-900">{receipt.receiptFolio}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 print:text-slate-500">
              Fecha de emisión: <span className="font-medium text-slate-700 dark:text-slate-300 print:text-slate-700">{receipt.issuedAt}</span>
            </p>
          </div>
        </div>

        {/* Datos de la Vivienda y Residente */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50/80 dark:bg-white/5 p-5 print:bg-slate-50/80 print:border-slate-100">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Inmueble / Vivienda
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white print:text-slate-900 leading-tight">
              {unitTitle}
            </p>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 print:text-slate-600">
              {subtextoTerritorial}
            </p>
          </div>

          <div className="space-y-1 border-t sm:border-t-0 sm:border-l border-slate-200/60 dark:border-white/10 pt-3 sm:pt-0 sm:pl-4 print:border-slate-200/60">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Titular / Residente
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white print:text-slate-900 leading-tight">
              {receipt.residentName}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 print:text-slate-500">
              Emitido por: <span className="font-medium text-slate-700 dark:text-slate-300 print:text-slate-700">{receipt.adminName || 'Administración Condominal'}</span>
            </p>
          </div>
        </div>

        {/* Desglose de Conceptos */}
        <div className="mt-6">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 print:border-slate-200 print:text-slate-500">
                <th className="py-3 px-2">Concepto</th>
                <th className="py-3 px-2 text-center">Forma de Pago</th>
                <th className="py-3 px-2 text-center">Referencia</th>
                <th className="py-3 px-2 text-right">Importe</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5 print:divide-slate-100">
              <tr>
                <td className="py-4 px-2">
                  <p className="font-bold text-slate-900 dark:text-white print:text-slate-900">{receipt.concept}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 print:text-slate-500">Cuota ordinaria de mantenimiento y servicios</p>
                </td>
                <td className="py-4 px-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-300 print:text-slate-700">
                  {receipt.paymentMethod}
                </td>
                <td className="py-4 px-2 text-center text-xs font-mono text-slate-500 dark:text-slate-400 print:text-slate-500">
                  {receipt.referenceFolio || 'Cobranza Digital'}
                </td>
                <td className="py-4 px-2 text-right font-mono font-bold text-slate-900 dark:text-white print:text-slate-900">
                  ${formattedAmount} MXN
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-900 dark:border-white/20 font-bold print:border-slate-900">
                <td colSpan={3} className="py-3 px-2 text-right text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 print:text-slate-600">
                  Total Pagado en Moneda Nacional:
                </td>
                <td className="py-3 px-2 text-right font-mono text-lg text-emerald-700 dark:text-emerald-400 print:text-emerald-700">
                  ${formattedAmount} MXN
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Certificación Criptográfica y QR */}
        <div className="mt-8 flex flex-col-reverse items-center justify-between gap-6 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/5 p-5 sm:flex-row print:bg-slate-50/50 print:border-slate-200">
          <div className="flex-1 space-y-1.5 text-xs text-slate-600 dark:text-slate-300 print:text-slate-600">
            <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white print:text-slate-900">
              <FileCheck2 size={16} className="text-[#00875a] dark:text-emerald-400 print:text-[#00875a]" />
              Sello Digital de Autenticidad (SHA-256)
            </div>
            <p className="font-mono text-[11px] text-slate-700 dark:text-slate-300 print:text-slate-700 break-all select-all bg-white dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-white/10 print:bg-white print:border-slate-200 p-2">
              {receipt.verificationHash}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-500 leading-relaxed pt-1">
              Este comprobante certifica la recepción de la cuota condominal y avala la solvencia del inmueble para el período amparado conforme al reglamento interno.
            </p>
          </div>

          <div className="shrink-0 flex flex-col items-center bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
            <QRCodeSVG
              value={receiptUrl}
              size={100}
              level="M"
              includeMargin={false}
            />
            <span className="mt-1 text-[9px] font-bold text-slate-500 uppercase tracking-wider">
              Escanear para Validar
            </span>
          </div>
        </div>

        {/* Pie de Recibo */}
        <div className="mt-6 border-t border-slate-100 dark:border-white/10 pt-4 flex flex-col items-center justify-center text-center gap-1.5 text-slate-400 print:border-slate-100">
          <p className="font-semibold uppercase tracking-wider text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-500">
            Documento informativo sin validez fiscal
          </p>
          <p className="text-[10px]">
            QoreLiving Platform · Comprobante Electrónico Condominal Inmutable · Folio {receipt.receiptFolio}
          </p>
        </div>
      </div>
    </div>
  );
}
