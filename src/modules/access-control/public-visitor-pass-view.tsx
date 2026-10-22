'use client';

import { Car, Clock, Download, Home, ShieldCheck, User, UserCheck } from 'lucide-react';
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
    <main className="min-h-screen bg-slate-100 p-4 py-8 flex items-center justify-center">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 p-6 text-white">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-sky-400">
                QoreLiving · Control de Acceso
              </span>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
                Pase de Visitante
              </h1>
              <p className="mt-0.5 text-xs text-slate-300">
                {pass.developmentName} · {pass.clusterName}
              </p>
            </div>
            <Badge className="border-emerald-400/30 bg-emerald-500/20 text-emerald-300">
              <ShieldCheck size={14} className="mr-1" />
              Autorizado
            </Badge>
          </div>
        </div>

        <div className="p-6">
          <div className="border-b border-slate-100 pb-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Visitante
            </span>
            <p className="mt-1 text-2xl font-bold text-slate-900">{pass.visitorName}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 border-b border-slate-100 py-4 text-sm">
            <div>
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Home size={14} /> Destino
              </span>
              <p className="mt-1 font-semibold text-slate-900">{pass.unitNumber}</p>
            </div>
            <div>
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <User size={14} /> Anfitrión
              </span>
              <p className="mt-1 font-semibold text-slate-900">{pass.hostName}</p>
            </div>
            <div>
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                {pass.accessType === 'VEHICLE' ? <Car size={14} /> : <UserCheck size={14} />}
                Acceso
              </span>
              <p className="mt-1 font-semibold text-slate-900">
                {pass.accessType === 'VEHICLE'
                  ? `Vehicular (${pass.vehiclePlates || 'N/A'})`
                  : 'Peatonal'}
              </p>
            </div>
            <div>
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Clock size={14} /> Vigencia
              </span>
              <p className="mt-1 font-semibold text-slate-900">{validUntilStr}</p>
            </div>
          </div>

          <div className="my-6 flex flex-col items-center justify-center text-center">
            <div className="rounded-3xl border-2 border-slate-200/90 bg-white p-4 shadow-sm">
              <QRCodeCanvas
                id="public-pass-qr"
                value={pass.token}
                size={270}
                level="L"
                includeMargin
              />
            </div>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3.5 py-1 font-mono text-xs font-semibold text-slate-700">
              <span>ID Pase: #{pass.passId.slice(-8).toUpperCase()}</span>
            </div>
            <p className="mt-2 text-xs font-semibold text-slate-700">
              Muestra este código al personal de seguridad en caseta
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Pase válido para un ingreso a la privada
            </p>
          </div>

          <Button
            type="button"
            onClick={downloadPass}
            className="h-12 w-full rounded-2xl bg-emerald-600 font-semibold text-white shadow-sm hover:bg-emerald-700"
          >
            <Download size={18} className="mr-2" />
            Descargar Imagen del Pase
          </Button>
        </div>
      </div>
    </main>
  );
}
