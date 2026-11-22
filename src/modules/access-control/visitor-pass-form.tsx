'use client';

import { FormEvent, useState } from 'react';
import {
  Car,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Home,
  Info,
  Maximize2,
  QrCode,
  RotateCcw,
  Share2,
  ShieldCheck,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { createVisitorPass, type VisitorPassResult } from './qr';

function getLocalNowString(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function formatDisplayDate(dateIso: string): string {
  try {
    const d = new Date(dateIso);
    return d.toLocaleString('es-MX', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return dateIso;
  }
}

interface VisitorPassFormProps {
  unitId: string;
  defaultUnitNumber?: string;
  defaultClusterName?: string;
  defaultDevelopmentName?: string;
  defaultHostName?: string;
}

export function VisitorPassForm({
  unitId,
  defaultUnitNumber = 'Casa 01',
  defaultClusterName = 'Senderos Mz 18 Lt 1',
  defaultDevelopmentName = 'Los Héroes Tecámac',
  defaultHostName = 'Omar Jiménez',
}: VisitorPassFormProps) {
  const [visitorName, setVisitorName] = useState('');
  const [accessType, setAccessType] = useState<'PEDESTRIAN' | 'VEHICLE'>('PEDESTRIAN');
  const [vehiclePlates, setVehiclePlates] = useState('');
  const [validFrom, setValidFrom] = useState(getLocalNowString());
  const [validUntil, setValidUntil] = useState('');

  const [pass, setPass] = useState<VisitorPassResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imageNotice, setImageNotice] = useState(false);
  const [expandedQr, setExpandedQr] = useState(false);

  function renderPassCanvas(currentPass: VisitorPassResult): HTMLCanvasElement | null {
    const qrCanvas = document.getElementById('visitor-pass-qr-canvas') as HTMLCanvasElement | null;
    if (!qrCanvas) return null;

    const canvas = document.createElement('canvas');
    const width = 800;
    const height = 1200;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Card background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    // Border
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, width - 40, height - 40);

    // Header gradient banner
    const grad = ctx.createLinearGradient(20, 20, width - 20, 160);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(1, '#1E293B');
    ctx.fillStyle = grad;
    ctx.fillRect(20, 20, width - 40, 150);

    // Brand tag
    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('QORELIVING · CONTROL DE ACCESOS', 50, 65);

    // Pass title
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('PASE DIGITAL DE VISITANTE', 50, 105);

    // Fraccionamiento subtitle
    ctx.fillStyle = '#94A3B8';
    ctx.font = '16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`${currentPass.developmentName} · ${currentPass.clusterName}`, 50, 138);

    // Authorization badge
    ctx.fillStyle = '#ECFDF5';
    ctx.beginPath();
    ctx.roundRect(width - 235, 55, 185, 42, 21);
    ctx.fill();
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#065F46';
    ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓ AUTORIZADO', width - 142, 81);
    ctx.textAlign = 'left';

    // Visitor Label & Name
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('NOMBRE DEL VISITANTE', 50, 220);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 32px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(currentPass.visitorName.toUpperCase(), 50, 260);

    // Divider line
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(50, 285);
    ctx.lineTo(width - 50, 285);
    ctx.stroke();

    // Key details: Unit and Host
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('DIRECCIÓN QUE VISITA', 50, 325);
    ctx.fillText('A QUIEN VISITA (ANFITRIÓN)', 430, 325);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(currentPass.unitNumber, 50, 355);
    ctx.fillText(currentPass.hostName, 430, 355);

    // Access Type & Vehicle Plates
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('TIPO DE ACCESO', 50, 410);
    if (currentPass.accessType === 'VEHICLE') {
      ctx.fillText('PLACAS REGISTRADAS', 430, 410);
    }

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(currentPass.accessType === 'VEHICLE' ? '🚗 Vehicular' : '🚶 Peatonal', 50, 440);
    if (currentPass.accessType === 'VEHICLE') {
      ctx.fillText(currentPass.vehiclePlates || 'N/A', 430, 440);
    }

    // Validity range
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('PERIODO DE VIGENCIA', 50, 495);

    ctx.fillStyle = '#0F172A';
    ctx.font = '16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(
      `Desde: ${formatDisplayDate(currentPass.validFrom)}   |   Hasta: ${formatDisplayDate(currentPass.validUntil)}`,
      50,
      525
    );

    // QR Box background - Amplio y nítido para escaneo a distancia
    const boxSize = 470;
    const boxX = (width - boxSize) / 2;
    const boxY = 550;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxSize, boxSize, 28);
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 3;
    ctx.stroke();

    // QR Image - Mucho más grande, simple y legible
    const qrSize = 430;
    const qrX = (width - qrSize) / 2;
    const qrY = boxY + (boxSize - qrSize) / 2;
    ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

    // Instructions
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Muestra este código QR al personal de seguridad en caseta', width / 2, 1060);

    ctx.fillStyle = '#64748B';
    ctx.font = '15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('Válido para un único registro de entrada a la privada', width / 2, 1090);

    // Footer notice
    ctx.fillStyle = '#94A3B8';
    ctx.font = '13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(`QoreLiving Residencial  ·  Pase #${currentPass.passId}`, width / 2, 1145);

    return canvas;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setImageNotice(false);

    try {
      const result = await createVisitorPass({
        unitId,
        visitorName,
        vehiclePlates: accessType === 'VEHICLE' ? vehiclePlates : undefined,
        accessType,
        validFrom,
        validUntil: validUntil.trim() ? validUntil : undefined,
      });
      setPass(result);
    } catch (nextError) {
      setError(
        nextError instanceof Error
          ? nextError.message
          : 'No fue posible generar el pase de visita.'
      );
    } finally {
      setBusy(false);
    }
  }

  function downloadPassImage() {
    if (!pass) return;
    const canvas = renderPassCanvas(pass);
    if (!canvas) return;

    const link = document.createElement('a');
    link.download = `Pase-Acceso-${pass.visitorName.trim().replace(/\s+/g, '_')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  async function shareWhatsApp() {
    if (!pass) return;

    const canvas = renderPassCanvas(pass);
    const platesText =
      pass.accessType === 'VEHICLE' && pass.vehiclePlates
        ? `\n🚘 *Placas:* ${pass.vehiclePlates}`
        : '';

    // Enlace público al pase digital (con token para visualización instantánea)
    const passUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/pases/${pass.passId}?t=${encodeURIComponent(pass.token)}`
        : '';

    const text =
      `*Pase de Acceso - QoreLiving*\n` +
      `¡Hola ${pass.visitorName}! Te comparto tu pase digital para ingresar a *${pass.clusterName}* (${pass.developmentName}):\n\n` +
      `📍 *Destino:* ${pass.unitNumber}\n` +
      `👤 *Anfitrión:* ${pass.hostName}\n` +
      `🚶 *Tipo de acceso:* ${pass.accessType === 'VEHICLE' ? 'Vehicular' : 'Peatonal'}${platesText}\n` +
      `⏰ *Válido hasta:* ${formatDisplayDate(pass.validUntil)}\n\n` +
      `📲 *Abre tu pase digital y código QR aquí:*\n${passUrl}\n\n` +
      `_Muestra la imagen descargada o el enlace al personal de seguridad en caseta._`;

    if (canvas) {
      try {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/png')
        );

        if (blob) {
          const file = new File(
            [blob],
            `Pase-Acceso-${pass.visitorName.trim().replace(/\s+/g, '_')}.png`,
            { type: 'image/png' }
          );

          // 1. En móviles (iOS / Android) que soportan compartir archivos:
          // Abre directamente la hoja del sistema compartiendo la imagen adjunta + texto
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: 'Pase de Acceso - QoreLiving',
              text,
              files: [file],
            });
            return;
          }

          // 2. En escritorio / WhatsApp Web (donde el navegador no permite inyectar archivos vía URL):
          // Copiamos la imagen al portapapeles para que baste con pulsar Ctrl+V / Cmd+V
          if (navigator.clipboard && window.ClipboardItem) {
            try {
              await navigator.clipboard.write([
                new ClipboardItem({ 'image/png': blob }),
              ]);
            } catch {}
          }

          // Descargamos la imagen automáticamente
          downloadPassImage();
          setImageNotice(true);
        }
      } catch (err) {
        console.warn('Share error:', err);
      }
    }

    // Abre WhatsApp con el texto y el enlace directo al pase QR
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  }

  function copyToken() {
    if (!pass) return;
    navigator.clipboard.writeText(pass.token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  function resetForm() {
    setPass(null);
    setVisitorName('');
    setVehiclePlates('');
    setAccessType('PEDESTRIAN');
    setValidFrom(getLocalNowString());
    setValidUntil('');
    setError('');
    setImageNotice(false);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Columna Izquierda: Formulario Dinámico */}
      <section className="lg:col-span-6 xl:col-span-5">
        <Card className="rounded-[2.5rem] liquid-glass-elevated border border-white/85 dark:border-white/10 shadow-xl py-0 gap-0 overflow-hidden">
          <CardHeader className="p-6 sm:p-7 pb-4">
            <CardTitle className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Datos de la visita
            </CardTitle>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Genera la autorización para tu invitado en{' '}
              <span className="font-bold text-slate-800 dark:text-slate-200">{defaultUnitNumber}</span>.
            </p>
          </CardHeader>

          <CardContent className="p-6 sm:p-7 pt-0">
            <form onSubmit={submit} className="space-y-4">
              {/* Nombre del visitante */}
              <div>
                <label
                  htmlFor="visitorName"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                >
                  Nombre del visitante <span className="text-rose-500">*</span>
                </label>
                <div className="relative mt-1">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    <User size={18} />
                  </div>
                  <input
                    id="visitorName"
                    name="visitorName"
                    required
                    value={visitorName}
                    onChange={(e) => setVisitorName(e.target.value)}
                    placeholder="Ej. Maria Mirel Mendez"
                    maxLength={120}
                    className="h-11 w-full rounded-2xl liquid-input pl-10 pr-4 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Tipo de acceso dinámico */}
              <div>
                <label
                  htmlFor="accessType"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                >
                  Tipo de acceso <span className="text-rose-500">*</span>
                </label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAccessType('PEDESTRIAN')}
                    className={`flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border p-2.5 text-xs font-bold transition-all liquid-pill ${
                      accessType === 'PEDESTRIAN'
                        ? 'border-emerald-500/40 bg-emerald-50/90 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-500/50 shadow-xs'
                        : 'border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    <UserCheck size={18} />
                    <span>Peatonal</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAccessType('VEHICLE')}
                    className={`flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border p-2.5 text-xs font-bold transition-all liquid-pill ${
                      accessType === 'VEHICLE'
                        ? 'border-emerald-500/40 bg-emerald-50/90 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-500/50 shadow-xs'
                        : 'border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    <Car size={18} />
                    <span>Vehicular</span>
                  </button>
                </div>
              </div>

              {/* Placas: Dinámico - Sólo si es Vehicular */}
              {accessType === 'VEHICLE' && (
                <div className="rounded-2xl liquid-glass-subtle p-3.5 border border-white/60 dark:border-white/10">
                  <label
                    htmlFor="vehiclePlates"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Placas del vehículo <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative mt-1">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                      <Car size={18} />
                    </div>
                    <input
                      id="vehiclePlates"
                      name="vehiclePlates"
                      required={accessType === 'VEHICLE'}
                      value={vehiclePlates}
                      onChange={(e) => setVehiclePlates(e.target.value.toUpperCase())}
                      placeholder="Ej. PBS-6921"
                      maxLength={15}
                      className="h-11 w-full rounded-2xl liquid-input pl-10 pr-4 text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    Obligatorio para vehículos para agilizar el acceso en caseta.
                  </p>
                </div>
              )}

              {/* Rango de Tiempo: Desde (obligatorio) y Hasta (opcional / removible) */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="validFrom"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Desde <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="validFrom"
                    name="validFrom"
                    type="datetime-local"
                    required
                    value={validFrom}
                    onChange={(e) => setValidFrom(e.target.value)}
                    className="h-11 w-full rounded-2xl liquid-input px-3 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 font-medium">Inicio de vigencia.</p>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="validUntil"
                      className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                    >
                      Hasta <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">(Opcional)</span>
                    </label>
                    {validUntil && (
                      <button
                        type="button"
                        onClick={() => setValidUntil('')}
                        className="text-xs font-bold text-rose-500 hover:underline"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                  <input
                    id="validUntil"
                    name="validUntil"
                    type="datetime-local"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="h-11 w-full rounded-2xl liquid-input px-3 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                    {validUntil ? 'Expiración fijada.' : 'Por defecto 24 horas.'}
                  </p>
                </div>
              </div>

              {/* Error feedback */}
              {error && (
                <div className="rounded-2xl border border-rose-300/70 dark:border-rose-800 bg-rose-50/90 dark:bg-rose-950/40 p-3.5 text-xs font-bold text-rose-800 dark:text-rose-300 liquid-glass-subtle">
                  {error}
                </div>
              )}

              {/* Submit CTA */}
              <Button
                type="submit"
                disabled={busy}
                className="h-12 w-full rounded-full bg-gradient-to-r from-[#00875a] to-[#00a36c] hover:opacity-95 text-base font-bold text-white shadow-md transition-all active:scale-[0.99] disabled:opacity-50 liquid-pill"
              >
                {busy ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Generando pase...
                  </span>
                ) : (
                  'Generar pase de invitado'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </section>

      {/* Columna Derecha: Pase Personalizado y Descargable */}
      <section className="lg:col-span-6 xl:col-span-7">
        {pass ? (
          <div className="space-y-4">
            {/* Aviso especial cuando se comparte por WhatsApp en escritorio */}
            {imageNotice && (
              <div className="rounded-[2rem] border border-emerald-400/40 dark:border-emerald-500/30 bg-emerald-50/90 dark:bg-emerald-950/40 p-4 text-emerald-950 dark:text-emerald-200 shadow-sm animate-in fade-in liquid-glass-subtle">
                <div className="flex items-start gap-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                    <Check size={20} />
                  </div>
                  <div className="text-sm">
                    <p className="font-bold text-emerald-950 dark:text-emerald-200">
                      ¡Imagen copiada al portapapeles y descargada!
                    </p>
                    <p className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed font-medium">
                      Por políticas de seguridad web, WhatsApp no permite que los sitios web adjunten imágenes automáticamente.
                      <strong> Para enviar la imagen a tu invitado:</strong>
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/90 dark:bg-slate-800/90 px-3 py-1 font-bold text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40 shadow-xs">
                        1. En el chat de WhatsApp presiona <kbd className="font-mono">Ctrl + V</kbd> (o <kbd className="font-mono">Cmd + V</kbd>)
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/90 dark:bg-slate-800/90 px-3 py-1 font-bold text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40 shadow-xs">
                        2. O arrastra la imagen descargada
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tarjeta del Pase Personalizado (Apple Wallet Pass) */}
            <div className="overflow-hidden rounded-[2.5rem] liquid-glass-elevated border border-white/85 dark:border-white/10 shadow-2xl transition-all">
              {/* Header con gradiente elegante */}
              <div className="relative overflow-hidden bg-gradient-to-br from-[#0b1b30] via-[#0e2a4a] to-[#005a3c] p-6 text-white">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
                <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-emerald-400/20 blur-2xl" />

                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300 backdrop-blur-md border border-white/15">
                      QoreLiving · Control de Acceso
                    </span>
                    <h2 className="mt-2 text-xl font-extrabold tracking-tight text-white md:text-2xl">
                      Pase Digital de Visitante
                    </h2>
                    <p className="mt-0.5 text-xs text-emerald-100/80 font-medium">
                      {pass.developmentName} · {pass.clusterName}
                    </p>
                  </div>
                  <Badge className="border-emerald-400/40 bg-emerald-500/25 text-emerald-200 backdrop-blur-sm font-bold liquid-pill">
                    <ShieldCheck size={14} className="mr-1" />
                    Autorizado
                  </Badge>
                </div>
              </div>

              {/* Cuerpo del Pase con información personalizada */}
              <div className="p-6 sm:p-7">
                {/* Visitante */}
                <div className="mb-5 pb-4 border-b border-slate-200/50 dark:border-slate-800/60">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Visitante Autorizado
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                    {pass.visitorName}
                  </p>
                </div>

                {/* Grid con Dirección, Anfitrión y Acceso */}
                <div className="grid grid-cols-2 gap-4 pb-5 border-b border-slate-200/50 dark:border-slate-800/60 text-sm">
                  <div>
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 dark:text-slate-500">
                      <Home size={14} /> Dirección que visita
                    </span>
                    <p className="mt-1 font-bold text-slate-900 dark:text-white">{pass.unitNumber}</p>
                  </div>

                  <div>
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 dark:text-slate-500">
                      <User size={14} /> Anfitrión que autoriza
                    </span>
                    <p className="mt-1 font-bold text-slate-900 dark:text-white">{pass.hostName}</p>
                  </div>

                  <div>
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 dark:text-slate-500">
                      {pass.accessType === 'VEHICLE' ? <Car size={14} /> : <UserCheck size={14} />}
                      Tipo de acceso
                    </span>
                    <p className="mt-1 font-bold text-slate-900 dark:text-white">
                      {pass.accessType === 'VEHICLE' ? 'Vehicular' : 'Peatonal'}
                      {pass.accessType === 'VEHICLE' && pass.vehiclePlates && (
                        <span className="ml-1 text-xs text-blue-700 dark:text-blue-400 font-mono">
                          ({pass.vehiclePlates})
                        </span>
                      )}
                    </p>
                  </div>

                  <div>
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 dark:text-slate-500">
                      <Clock size={14} /> Válido hasta
                    </span>
                    <p className="mt-1 font-bold text-slate-900 dark:text-white">
                      {formatDisplayDate(pass.validUntil)}
                    </p>
                  </div>
                </div>

                {/* Contenedor del Código QR - Ampliado, nítido y en placa blanca pura */}
                <div className="my-6 flex flex-col items-center justify-center text-center">
                  <div
                    onClick={() => setExpandedQr(true)}
                    className="group relative cursor-pointer rounded-3xl border border-slate-200/90 dark:border-slate-700 bg-white p-5 sm:p-6 shadow-md transition-all hover:scale-[1.01] hover:shadow-xl"
                    title="Toca para ampliar el código en pantalla completa"
                  >
                    <QRCodeCanvas
                      id="visitor-pass-qr-canvas"
                      value={pass.token}
                      size={280}
                      level="L"
                      includeMargin
                    />
                    <span className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-slate-900/85 px-3 py-1 text-xs font-bold text-white shadow-sm opacity-90 transition group-hover:opacity-100 liquid-pill">
                      <Maximize2 size={13} /> Ampliar
                    </span>
                  </div>

                  <div className="mt-3.5 inline-flex items-center gap-2 rounded-full bg-slate-100 dark:bg-slate-800 px-3.5 py-1 font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>ID Pase: #{pass.passId.slice(-8).toUpperCase()}</span>
                  </div>

                  <p className="mt-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                    Muestra este código al personal de seguridad en caseta
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                    Vigencia: {formatDisplayDate(pass.validFrom)} – {formatDisplayDate(pass.validUntil)}
                  </p>
                </div>

                {/* Acciones para Compartir y Descargar */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <Button
                    type="button"
                    onClick={downloadPassImage}
                    className="min-h-[48px] w-full rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold shadow-md hover:bg-slate-800 dark:hover:bg-slate-100 active:scale-[0.99] liquid-pill"
                  >
                    <Download size={18} className="mr-2" />
                    <span>Descargar Pase (PNG)</span>
                  </Button>

                  <Button
                    type="button"
                    onClick={shareWhatsApp}
                    variant="outline"
                    className="min-h-[48px] w-full rounded-full border-0 bg-[#25D366] hover:bg-[#20ba59] text-white font-bold shadow-md active:scale-[0.99] liquid-pill"
                  >
                    <Share2 size={18} className="mr-2 text-white" />
                    <span>Compartir por WhatsApp</span>
                  </Button>
                </div>

                {/* Enlace directo para abrir el pase digital en el navegador */}
                <div className="mt-4 text-center">
                  <a
                    href={`/pases/${pass.passId}?t=${encodeURIComponent(pass.token)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-blue-700 dark:text-blue-400 hover:underline font-bold"
                  >
                    <ExternalLink size={13} />
                    <span>Ver pase digital en pestaña nueva (enlace para el invitado)</span>
                  </a>
                </div>

                <div className="mt-3.5 flex items-center justify-between pt-3.5 border-t border-slate-200/50 dark:border-slate-800/60">
                  <button
                    type="button"
                    onClick={copyToken}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition"
                  >
                    {copied ? (
                      <>
                        <Check size={14} className="text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-700 dark:text-emerald-400">¡Token copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} />
                        <span>Copiar token de acceso</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={resetForm}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 transition"
                  >
                    <RotateCcw size={14} />
                    <span>Crear otro pase</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Placeholder de preview mientras el residente llena el formulario */
          <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-[2.5rem] border border-dashed border-slate-300/80 dark:border-slate-700 liquid-glass p-8 text-center">
            <div className="grid h-16 w-16 place-items-center rounded-3xl bg-blue-500/15 border border-blue-400/30 text-blue-700 dark:text-blue-400 shadow-sm">
              <QrCode size={32} />
            </div>
            <h3 className="mt-4 text-base font-extrabold text-slate-900 dark:text-white">
              Pase digital listo para generar
            </h3>
            <p className="mt-2 max-w-sm text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Completa los datos del visitante a la izquierda. Se generará un pase personalizado con código QR que podrás descargar o enviar por WhatsApp a tu invitado para mostrar a seguridad.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-semibold">
              <span className="rounded-full bg-white/70 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60 px-3.5 py-1 text-slate-700 dark:text-slate-300">
                📍 {defaultDevelopmentName}
              </span>
              <span className="rounded-full bg-white/70 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60 px-3.5 py-1 text-slate-700 dark:text-slate-300">
                🏠 {defaultUnitNumber}
              </span>
              <span className="rounded-full bg-white/70 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60 px-3.5 py-1 text-slate-700 dark:text-slate-300">
                👤 {defaultHostName}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Modal Pantalla Completa para Caseta */}
      {expandedQr && pass && (
        <div
          onClick={() => setExpandedQr(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 dark:bg-slate-950/80 p-4 backdrop-blur-md animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[2.5rem] liquid-glass-elevated border border-white/85 dark:border-white/10 p-6 text-center shadow-2xl animate-in zoom-in-95 backdrop-blur-3xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/50 dark:border-slate-800/60">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Pase de Visitante
              </span>
              <button
                type="button"
                onClick={() => setExpandedQr(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-white/80 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 liquid-pill"
              >
                <X size={20} />
              </button>
            </div>

            <p className="mt-3 text-xl font-extrabold text-slate-900 dark:text-white">{pass.visitorName}</p>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{pass.unitNumber} · {pass.clusterName}</p>

            <div className="my-5 flex justify-center">
              <div className="rounded-3xl border border-slate-200/90 dark:border-slate-700 bg-white p-4 shadow-md">
                <QRCodeCanvas
                  value={pass.token}
                  size={280}
                  level="L"
                  includeMargin
                />
              </div>
            </div>

            <p className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
              ID Pase: #{pass.passId.slice(-8).toUpperCase()}
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
              Presenta este código al oficial de caseta para ingresar
            </p>

            <Button
              type="button"
              onClick={() => setExpandedQr(false)}
              className="mt-4 h-12 w-full rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold hover:bg-slate-800 dark:hover:bg-slate-100 liquid-pill"
            >
              Cerrar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
