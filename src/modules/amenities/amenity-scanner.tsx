'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Clock,
  History,
  Home,
  Loader2,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { normalizeScannedQrPayload } from '@/modules/access-control/qr-utils';
import {
  recordAmenityCheckIn,
  validateAmenityAccess,
  type AmenityAccessValidationResult,
  type AmenityCheckInItem,
} from './actions';

interface AmenityScannerProps {
  clusterName: string;
  initialCheckIns?: AmenityCheckInItem[];
}

export function AmenityScanner({ clusterName, initialCheckIns = [] }: AmenityScannerProps) {
  const scannerContainerId = 'clubhouse-amenity-qr-reader';
  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const isScanningLock = useRef<boolean>(false);

  const [scanning, setScanning] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [validatingText, setValidatingText] = useState(false);
  const [result, setResult] = useState<AmenityAccessValidationResult | null>(null);
  const [checkIns, setCheckIns] = useState<AmenityCheckInItem[]>(initialCheckIns);
  const [checkInDone, setCheckInDone] = useState(false);
  const [checkInLoading, setCheckInLoading] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Validar token, QR o número de casa
  async function handleValidate(value: string) {
    const clean = normalizeScannedQrPayload(value);
    if (!clean) return;

    try {
      setLoading(true);
      setValidatingText(true);
      setCheckInDone(false);
      setFeedbackMsg('');
      setCameraError(null);

      // Feedback háptico
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(100);
        } catch {}
      }

      const res = await validateAmenityAccess(clean);
      setResult(res);

      // Si la reservación ya fue checked-in previamente
      if (res.reservationDetails?.checkedInAt) {
        setCheckInDone(true);
      }
    } catch (err) {
      setResult({
        valid: false,
        unitId: '',
        unitNumber: clean,
        residentName: 'Desconocido',
        isSolvent: false,
        currentBalance: '0.00',
        hasReservation: false,
        message: err instanceof Error ? err.message : 'Error al validar acceso.',
      });
    } finally {
      setLoading(false);
      setValidatingText(false);
    }
  }

  async function stopCamera() {
    if (html5QrCodeRef.current) {
      try {
        if (html5QrCodeRef.current.isScanning) {
          await html5QrCodeRef.current.stop();
        }
        await html5QrCodeRef.current.clear();
      } catch (err) {
        console.warn('Error al detener cámara de Casa Club:', err);
      }
      html5QrCodeRef.current = null;
    }
    setScanning(false);
    isScanningLock.current = false;
  }

  async function startCamera() {
    setResult(null);
    setCheckInDone(false);
    setFeedbackMsg('');
    setCameraError(null);
    isScanningLock.current = false;

    await stopCamera();

    try {
      const html5QrCode = new Html5Qrcode(scannerContainerId, {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        verbose: false,
        experimentalFeatures: {
          useBarCodeDetectorIfSupported: true,
        },
      });
      html5QrCodeRef.current = html5QrCode;

      setScanning(true);

      const qrboxFunction = (viewfinderWidth: number, viewfinderHeight: number) => {
        const edgeSize = Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.78);
        return {
          width: Math.max(edgeSize, 220),
          height: Math.max(edgeSize, 220),
        };
      };

      await html5QrCode.start(
        { facingMode: { ideal: 'environment' } },
        {
          fps: 15,
          qrbox: qrboxFunction,
          aspectRatio: 1.0,
          videoConstraints: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        },
        async (decodedText) => {
          if (isScanningLock.current) return;
          isScanningLock.current = true;

          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
              navigator.vibrate(100);
            } catch {}
          }

          setManualInput(decodedText);
          await stopCamera();
          await handleValidate(decodedText);
        },
        () => {
          // No-op para evitar spam de frames
        }
      );
    } catch (err) {
      console.error('Error al iniciar la cámara en Casa Club:', err);
      setCameraError(
        err instanceof Error
          ? err.message
          : 'No se pudo acceder a la cámara. Revisa permisos del navegador.'
      );
      setScanning(false);
      isScanningLock.current = false;
    }
  }

  useEffect(() => {
    return () => {
      if (html5QrCodeRef.current) {
        try {
          if (html5QrCodeRef.current.isScanning) {
            void html5QrCodeRef.current.stop();
          }
          void html5QrCodeRef.current.clear();
        } catch {}
      }
    };
  }, []);

  // Registrar check-in / ingreso en la bitácora
  async function handleCheckIn(allowWalkIn = false) {
    if (!result?.unitId) return;

    try {
      setCheckInLoading(true);
      const res = await recordAmenityCheckIn({
        unitId: result.unitId,
        bookingId: result.reservationDetails?.id,
        amenityId: result.reservationDetails?.amenityId,
        notes: allowWalkIn ? 'Ingreso sin reservación previa (Uso libre / Walk-in)' : undefined,
      });

      if (res.ok) {
        setCheckInDone(true);
        setFeedbackMsg(res.message);

        // Agregar al log visual inmediato
        const newLog: AmenityCheckInItem = {
          id: res.checkInId || String(Date.now()),
          unitNumber: result.unitNumber,
          residentName: result.residentName,
          amenityName: result.reservationDetails?.amenityName || 'Casa Club',
          checkedInAt: new Date().toISOString(),
          notes: allowWalkIn ? 'Uso libre' : 'Reservación confirmada',
        };
        setCheckIns((prev) => [newLog, ...prev]);
      } else {
        alert(res.message);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo registrar la entrada.');
    } finally {
      setCheckInLoading(false);
    }
  }

  function resetScanner() {
    setResult(null);
    setCheckInDone(false);
    setFeedbackMsg('');
    setManualInput('');
    isScanningLock.current = false;
    void startCamera();
  }

  return (
    <div className="space-y-6">
      {/* =========================================================================
          SECCIÓN PRINCIPAL DE ESCANEO (Grid 7 / 5)
         ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* COLUMNA IZQUIERDA: LECTOR CÁMARA Y BUSCADOR (7 COLS) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="liquid-glass-elevated rounded-[2.25rem] shadow-sm overflow-hidden border border-white/80 dark:border-white/10">
            <div className="p-5 border-b border-slate-200/60 dark:border-white/10 flex items-center justify-between bg-white/40 dark:bg-slate-800/40">
              <div>
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue-500/15 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/25 dark:border-blue-500/30">
                    <QrCode size={18} />
                  </span>
                  <span>Escáner de Acceso Casa Club</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">{clusterName}</p>
              </div>

              <Button
                type="button"
                onClick={() => (scanning ? void stopCamera() : void startCamera())}
                variant={scanning ? 'destructive' : 'default'}
                className={cn(
                  'min-h-[44px] rounded-2xl text-xs font-black px-4.5 flex items-center gap-2 transition-all active:scale-95 shadow-2xs cursor-pointer',
                  !scanning && 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white'
                )}
              >
                {scanning ? (
                  <>
                    <CameraOff size={16} />
                    <span>Detener Cámara</span>
                  </>
                ) : (
                  <>
                    <Camera size={16} />
                    <span>Activar Cámara</span>
                  </>
                )}
              </Button>
            </div>

            <div className="p-5 space-y-4">
              {/* Visor de video de la cámara Html5Qrcode */}
              <div className="relative aspect-video w-full overflow-hidden rounded-[2rem] bg-slate-950 flex items-center justify-center border border-slate-800 shadow-inner">
                <div
                  id={scannerContainerId}
                  className={cn('w-full h-full object-cover', !scanning && 'hidden')}
                />

                {/* Overlay de Validación Inmediata */}
                {validatingText && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/85 backdrop-blur-sm text-white space-y-2 animate-in fade-in">
                    <Loader2 size={36} className="animate-spin text-emerald-400" />
                    <p className="text-sm font-bold tracking-wide">Validando código QR…</p>
                    <p className="text-xs text-slate-400">Consultando solvencia y reservaciones</p>
                  </div>
                )}

                {scanning && !validatingText && (
                  <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                    <div className="h-48 w-48 sm:h-56 sm:w-56 rounded-3xl border-2 border-emerald-400 border-dashed animate-pulse bg-emerald-400/10 shadow-[0_0_30px_rgba(52,211,153,0.3)]" />
                  </div>
                )}

                {!scanning && !validatingText && (
                  <div className="text-center p-6 text-slate-400">
                    <div className="grid h-16 w-16 place-items-center rounded-3xl bg-slate-900 border border-slate-800 text-slate-400 mx-auto mb-3">
                      <Camera size={30} />
                    </div>
                    <p className="text-sm font-black text-slate-200">
                      Cámara inactiva
                    </p>
                    {cameraError ? (
                      <p className="text-xs text-rose-400 mt-1 max-w-xs mx-auto font-medium">
                        {cameraError}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto font-medium">
                        Presiona &quot;Activar Cámara&quot; o ingresa el número de casa abajo.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Formulario de búsqueda manual por número de casa o código */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleValidate(manualInput);
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                  />
                  <input
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="Número de casa (ej. Casa 02, 2) o código..."
                    className="liquid-input w-full rounded-2xl pl-10 pr-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 min-h-[46px]"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading || !manualInput.trim()}
                  className="min-h-[46px] rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 dark:from-slate-800 dark:to-slate-700 hover:from-slate-800 hover:to-slate-700 text-white font-black text-xs px-5 shadow-xs shrink-0 active:scale-95 transition-all cursor-pointer"
                >
                  {loading ? (
                    <RefreshCw size={15} className="animate-spin" />
                  ) : (
                    <span>Validar</span>
                  )}
                </Button>
              </form>
            </div>
          </div>
        </div>

        {/* COLUMNA DERECHA: RESULTADO DE VALIDACIÓN (5 COLS) */}
        <div className="lg:col-span-5 space-y-4">
          {result ? (
            <div
              className={cn(
                'liquid-glass-elevated rounded-[2.25rem] border-2 shadow-lg overflow-hidden transition-all animate-in fade-in zoom-in-95',
                result.valid
                  ? 'border-emerald-500/80 dark:border-emerald-500/60'
                  : !result.isSolvent
                  ? 'border-rose-500/80 dark:border-rose-500/60'
                  : 'border-amber-500/80 dark:border-amber-500/60'
              )}
            >
              {/* Cabecera del resultado */}
              <div
                className={cn(
                  'p-6 text-white',
                  result.valid
                    ? 'bg-gradient-to-r from-emerald-700 to-teal-800'
                    : !result.isSolvent
                    ? 'bg-gradient-to-r from-rose-700 to-red-800'
                    : 'bg-gradient-to-r from-amber-600 to-amber-700'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-white/90">
                    {result.valid
                      ? 'Acceso Permitido'
                      : !result.isSolvent
                      ? 'Acceso Denegado'
                      : 'Atención Requerida'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {result.valid ? (
                      <CheckCircle2 size={22} className="text-white" />
                    ) : !result.isSolvent ? (
                      <XCircle size={22} className="text-white" />
                    ) : (
                      <AlertTriangle size={22} className="text-white" />
                    )}
                  </div>
                </div>

                <h3 className="mt-2 text-2xl font-black tracking-tight">
                  {result.unitNumber || 'Vivienda'}
                </h3>
                <p className="mt-0.5 text-xs text-white/90 font-medium">
                  {result.residentName}
                </p>
              </div>

              {/* Cuerpo del resultado */}
              <div className="p-6 space-y-4 bg-white/70 dark:bg-slate-900/90">
                {/* Badges de estatus */}
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      'liquid-pill text-xs font-black px-3 py-1',
                      result.isSolvent
                        ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                        : 'border-rose-500/30 bg-rose-500/15 text-rose-800 dark:text-rose-300'
                    )}
                  >
                    {result.isSolvent
                      ? '✓ Al corriente'
                      : result.currentBalance && Number(result.currentBalance) > 0
                      ? `Adeudo $${Number(result.currentBalance).toFixed(2)}`
                      : '✗ Adeudo pendiente'}
                  </span>

                  <span
                    className={cn(
                      'liquid-pill text-xs font-black px-3 py-1',
                      result.hasReservation
                        ? 'border-blue-500/30 bg-blue-500/15 text-blue-800 dark:text-blue-300'
                        : 'border-amber-500/30 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    )}
                  >
                    {result.hasReservation
                      ? '✓ Reservación Confirmada'
                      : 'Sin Reservación Hoy'}
                  </span>
                </div>

                {/* Detalles de la reservación (si aplica) */}
                {result.hasReservation && result.reservationDetails && (
                  <div className="liquid-glass-subtle rounded-2xl p-4 space-y-2 text-xs border border-white/60 dark:border-white/10">
                    <p className="font-black text-slate-900 dark:text-white text-sm">
                      {result.reservationDetails.amenityName}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                      <span className="flex items-center gap-1.5 font-bold">
                        <Clock size={14} className="text-blue-600 dark:text-blue-400" />
                        {result.reservationDetails.start_time} - {result.reservationDetails.end_time} hrs
                      </span>
                      <span className="flex items-center gap-1.5 font-bold">
                        <Users size={14} className="text-blue-600 dark:text-blue-400" />
                        Aforo: {result.reservationDetails.guests || 'N/A'} pers.
                      </span>
                    </div>
                  </div>
                )}

                {/* Mensaje detallado */}
                <p className="text-xs text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                  {result.message}
                </p>

                {/* Feedback de check-in */}
                {feedbackMsg && (
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/15 dark:bg-emerald-500/20 p-3.5 text-xs font-black text-emerald-900 dark:text-emerald-300 flex items-center gap-2">
                    <Check size={16} className="text-emerald-600 shrink-0" />
                    <span>{feedbackMsg}</span>
                  </div>
                )}

                {/* Botón de acción Check-in */}
                <div className="pt-2 space-y-2.5">
                  {result.valid && !checkInDone && (
                    <Button
                      type="button"
                      disabled={checkInLoading}
                      onClick={() => void handleCheckIn(false)}
                      className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-black text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
                    >
                      <CheckCircle2 size={18} />
                      <span>
                        {checkInLoading ? 'Registrando...' : 'Registrar Entrada (Check-in)'}
                      </span>
                    </Button>
                  )}

                  {/* Si está al corriente pero sin reservación: opción de registrar walk-in */}
                  {result.isSolvent && !result.hasReservation && !checkInDone && (
                    <Button
                      type="button"
                      disabled={checkInLoading}
                      onClick={() => void handleCheckIn(true)}
                      variant="outline"
                      className="w-full min-h-[48px] rounded-2xl border-amber-300/80 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/25 font-black text-xs shadow-2xs flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
                    >
                      <User size={16} />
                      <span>Permitir Ingreso Libre / Walk-in</span>
                    </Button>
                  )}

                  {checkInDone && (
                    <div className="w-full rounded-2xl bg-emerald-500/15 dark:bg-emerald-500/20 p-3.5 text-center text-xs font-black text-emerald-900 dark:text-emerald-300 border border-emerald-500/25 dark:border-emerald-500/30">
                      ✓ Ingreso confirmado en bitácora
                    </div>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    onClick={resetScanner}
                    className="w-full min-h-[44px] text-xs font-bold border-slate-200 dark:border-slate-700 bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 dark:text-slate-100 rounded-xl cursor-pointer"
                  >
                    Escanear Siguiente Código
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="liquid-glass rounded-[2.25rem] border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center shadow-xs h-full flex flex-col items-center justify-center min-h-[280px]">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/15 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 mb-3 border border-blue-500/25 dark:border-blue-500/30 shadow-2xs">
                <QrCode size={26} />
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Esperando escaneo o búsqueda
              </h3>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500 max-w-xs font-medium">
                Apunta la cámara al carnet QR del residente o ingresa su número de casa para consultar reservaciones y solvencia.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* =========================================================================
          BITÁCORA DE INGRESOS DE HOY
         ========================================================================= */}
      <div className="liquid-glass rounded-[2.25rem] shadow-sm overflow-hidden border border-white/70 dark:border-white/10">
        <div className="p-5 border-b border-slate-200/60 dark:border-white/10 flex items-center justify-between bg-white/40 dark:bg-slate-800/40">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue-500/15 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/25 dark:border-blue-500/30">
              <History size={17} />
            </span>
            <h3 className="font-black text-base text-slate-900 dark:text-white">
              Bitácora de Check-in de Hoy ({checkIns.length})
            </h3>
          </div>
          <span className="liquid-pill px-3 py-1 text-xs font-extrabold text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-800/70 border-slate-200 dark:border-white/10">Casa Club</span>
        </div>

        <div>
          {checkIns.length === 0 ? (
            <div className="p-8 text-center text-xs font-medium text-slate-400 dark:text-slate-500">
              Aún no se registran ingresos a Casa Club en el turno de hoy.
            </div>
          ) : (
            <div className="divide-y divide-slate-100/80 dark:divide-white/5">
              {checkIns.map((item) => (
                <div
                  key={item.id}
                  className="p-4 flex items-center justify-between gap-3 hover:bg-white/60 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-2xl bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-black text-xs shrink-0 border border-emerald-500/25 dark:border-emerald-500/30">
                      <Home size={16} />
                    </div>
                    <div>
                      <p className="text-sm font-black text-slate-900 dark:text-white">
                        {item.unitNumber} · <span className="font-bold text-slate-700 dark:text-slate-300">{item.residentName}</span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        {item.amenityName} {item.notes ? `(${item.notes})` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="liquid-pill inline-flex items-center gap-1 text-xs font-extrabold text-slate-700 dark:text-slate-300 bg-white/70 dark:bg-slate-800/70 px-2.5 py-1 border-slate-200 dark:border-white/10">
                      <Clock size={12} />
                      {new Date(item.checkedInAt).toLocaleTimeString('es-MX', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
