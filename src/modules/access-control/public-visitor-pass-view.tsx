'use client';

import { useState } from 'react';
import {
  Car,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Home,
  Share2,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function PublicVisitorPassView({
  pass,
}: {
  pass: {
    passId: string;
    token: string;
    unitNumber: string;
    clusterName: string;
    developmentName: string;
    hostName: string;
    visitorName: string;
    accessType: 'PEDESTRIAN' | 'VEHICLE';
    vehiclePlates?: string;
    validFrom: string;
    validUntil: string;
    status: string;
  };
}) {
  const [sharedOrCopied, setSharedOrCopied] = useState(false);

  const passUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/pases/${encodeURIComponent(pass.passId)}`
      : `https://app.qoreliving.xyz/pases/${encodeURIComponent(pass.passId)}`;

  async function handleShare() {
    const shareData = {
      title: `Pase de Visitante - ${pass.visitorName}`,
      text: `Hola ${pass.visitorName}, te comparto tu Pase Digital de Acceso a ${pass.clusterName} (${pass.unitNumber}). Presenta este código QR en la caseta de vigilancia:`,
      url: passUrl,
    };

    if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        // Fallback si el usuario canceló la compartición o el navegador rechazó
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    // Fallback: Copiar enlace al portapapeles
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(passUrl);
      setSharedOrCopied(true);
      setTimeout(() => setSharedOrCopied(false), 2500);
    }
  }
  function downloadPass() {
    const qrCanvas = document.getElementById('public-pass-qr') as HTMLCanvasElement | null;
    if (!qrCanvas) return;

    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 1100;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 800, 1100);

    const grad = ctx.createLinearGradient(0, 0, 800, 150);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(1, '#1E293B');
    ctx.fillStyle = grad;
    ctx.fillRect(20, 20, 760, 140);

    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('QORELIVING · CONTROL DE ACCESO', 50, 65);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('PASE DIGITAL DE VISITANTE', 50, 105);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '16px sans-serif';
    ctx.fillText(`${pass.developmentName} · ${pass.clusterName}`, 50, 135);

    // Visitor
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('VISITANTE AUTORIZADO', 50, 210);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(pass.visitorName.toUpperCase(), 50, 250);

    // Grid
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('DIRECCIÓN QUE VISITA', 50, 310);
    ctx.fillText('ANFITRIÓN', 420, 310);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(pass.unitNumber, 50, 340);
    ctx.fillText(pass.hostName, 420, 340);

    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('TIPO DE ACCESO', 50, 395);
    ctx.fillText('VIGENCIA', 420, 395);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(
      pass.accessType === 'VEHICLE'
        ? `Vehicular (${pass.vehiclePlates || 'N/A'})`
        : 'Peatonal',
      50,
      425
    );
    const validUntilDate = new Date(pass.validUntil).toLocaleString('es-MX', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
    ctx.fillText(`Hasta: ${validUntilDate}`, 420, 425);

    // QR - Mucho más grande y visible
    const qrSize = 420;
    const qrX = (800 - qrSize) / 2;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(qrX - 20, 480, qrSize + 40, qrSize + 40, 24);
    ctx.fill();
    ctx.stroke();
    ctx.drawImage(qrCanvas, qrX, 500, qrSize, qrSize);

    // Security note
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Muestra este código al personal de seguridad en caseta', 400, 1020);

    ctx.fillStyle = '#64748B';
    ctx.font = '14px sans-serif';
    ctx.fillText(`ID Pase: #${pass.passId.slice(-8).toUpperCase()}`, 400, 1055);

    const link = document.createElement('a');
    link.download = `Pase-${pass.visitorName.replace(/\s+/g, '_')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  const validUntilStr = new Date(pass.validUntil).toLocaleString('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 p-4 py-8 flex items-center justify-center relative overflow-hidden">
      {/* Specular glows in background */}
      <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

      <div className="w-full max-w-md overflow-hidden rounded-[2.5rem] liquid-glass-elevated bg-white/95 dark:bg-slate-900/90 backdrop-blur-2xl shadow-2xl border border-white/40 dark:border-white/10 relative z-10">
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-800 p-6 sm:p-7 text-white">
          <div className="flex items-start justify-between">
            <div>
              <span className="liquid-pill px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-sky-300 bg-sky-400/10 border border-sky-400/20">
                Pase Digital de Acceso
              </span>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white">
                Pase de Visitante
              </h1>
              <p className="mt-1 text-xs text-slate-300">
                {pass.developmentName} · {pass.clusterName}
              </p>
            </div>
            <span className="liquid-pill inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-emerald-300 bg-emerald-500/20 border border-emerald-400/30">
              <ShieldCheck size={14} />
              Autorizado
            </span>
          </div>
        </div>

        <div className="p-6 sm:p-7">
          <div className="border-b border-slate-200/60 dark:border-white/10 pb-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Visitante Autorizado
            </span>
            <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">{pass.visitorName}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 border-b border-slate-200/60 dark:border-white/10 py-4 text-sm">
            <div>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                <Home size={14} className="text-blue-500" /> Destino
              </span>
              <p className="mt-1 font-bold text-slate-900 dark:text-white">{pass.unitNumber}</p>
            </div>
            <div>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                <User size={14} className="text-emerald-500" /> Anfitrión
              </span>
              <p className="mt-1 font-bold text-slate-900 dark:text-white">{pass.hostName}</p>
            </div>
            <div>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                {pass.accessType === 'VEHICLE' ? <Car size={14} className="text-indigo-400" /> : <UserCheck size={14} className="text-indigo-400" />}
                Acceso
              </span>
              <p className="mt-1 font-bold text-slate-900 dark:text-white">
                {pass.accessType === 'VEHICLE'
                  ? `Vehicular (${pass.vehiclePlates || 'N/A'})`
                  : 'Peatonal'}
              </p>
            </div>
            <div>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                <Clock size={14} className="text-amber-400" /> Vigencia
              </span>
              <p className="mt-1 font-bold text-slate-900 dark:text-white">{validUntilStr}</p>
            </div>
          </div>

          <div className="my-6 flex flex-col items-center justify-center text-center">
            <div className="rounded-3xl border-2 border-slate-200/90 dark:border-white/20 bg-white p-4 shadow-sm">
              <QRCodeCanvas
                id="public-pass-qr"
                value={pass.token}
                size={270}
                level="L"
                includeMargin
              />
            </div>
            <div className="mt-3.5 inline-flex items-center gap-2 liquid-pill bg-slate-100 dark:bg-white/10 px-4 py-1 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>ID Pase: #{pass.passId.slice(-8).toUpperCase()}</span>
            </div>
            <p className="mt-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Muestra este código al personal de seguridad en caseta
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Pase válido para un ingreso a la privada
            </p>
          </div>

          <div className="space-y-2.5">
            <Button
              type="button"
              onClick={handleShare}
              className="liquid-pill h-12 w-full bg-blue-600 font-bold text-sm text-white shadow-md hover:bg-blue-700 active:scale-[0.98] transition-all cursor-pointer"
            >
              {sharedOrCopied ? (
                <>
                  <CheckCircle2 size={18} className="mr-2 text-white" />
                  <span>¡Enlace de Pase Copiado!</span>
                </>
              ) : (
                <>
                  <Share2 size={18} className="mr-2" />
                  <span>Compartir por WhatsApp / App</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              onClick={downloadPass}
              variant="outline"
              className="liquid-pill h-11 w-full border-slate-300 dark:border-white/10 bg-white/70 dark:bg-white/5 font-semibold text-xs text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Download size={16} className="mr-2 text-slate-500 dark:text-slate-400" />
              Descargar Imagen del Pase
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
