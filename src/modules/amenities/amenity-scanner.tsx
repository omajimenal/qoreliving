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
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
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
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);

  const [scanning, setScanning] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AmenityAccessValidationResult | null>(null);
  const [checkIns, setCheckIns] = useState<AmenityCheckInItem[]>(initialCheckIns);
  const [checkInDone, setCheckInDone] = useState(false);
  const [checkInLoading, setCheckInLoading] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Validar token o número de casa
  async function handleValidate(value: string) {
    const clean = value.trim();
    if (!clean) return;

    try {
      setLoading(true);
      setCheckInDone(false);
      setFeedbackMsg('');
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
    }
  }

  // Iniciar cámara con ZXing
  async function startCamera() {
    if (!videoRef.current) return;
    setResult(null);
    setCheckInDone(false);
    setFeedbackMsg('');
    setScanning(true);

    try {
      const reader = new BrowserMultiFormatReader();
      controlsRef.current = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (decoded) => {
          if (decoded) {
            const text = decoded.getText();
            stopCamera();
            void handleValidate(text);
          }
        }
      );
    } catch (err) {
      console.error('Error al iniciar la cámara:', err);
      setScanning(false);
    }
  }

  function stopCamera() {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setScanning(false);
  }

  useEffect(() => {
    return () => {
      stopCamera();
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
  }

  return (
    <div className="space-y-6">
      {/* TARJETAS DE MÉTRICAS RÁPIDAS: GRID 2x2 EN MÓVIL (< md), 4 COLS EN DESKTOP */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs flex flex-col justify-between aspect-square sm:aspect-auto sm:min-h-[96px]">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600 font-bold text-xs">
            <History size={16} />
          </span>
          <div className="mt-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Ingresos Hoy</p>
            <p className="text-base font-extrabold text-slate-900 mt-0.5">{checkIns.length} check-in{checkIns.length === 1 ? '' : 's'}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs flex flex-col justify-between aspect-square sm:aspect-auto sm:min-h-[96px]">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 font-bold text-xs">
            <QrCode size={16} />
          </span>
          <div className="mt-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Escáner QR</p>
            <p className="text-sm font-extrabold text-slate-900 mt-0.5">{scanning ? 'Escaneando…' : 'Cámara Lista'}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs flex flex-col justify-between aspect-square sm:aspect-auto sm:min-h-[96px]">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 font-bold text-xs">
            <Sparkles size={16} />
          </span>
          <div className="mt-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Casa Club</p>
            <p className="text-sm font-extrabold text-slate-900 mt-0.5 truncate">{clusterName}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs flex flex-col justify-between aspect-square sm:aspect-auto sm:min-h-[96px]">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 font-bold text-xs">
            <CheckCircle2 size={16} />
          </span>
          <div className="mt-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Solvencia</p>
            <p className="text-sm font-extrabold text-slate-900 mt-0.5">En Vivo</p>
          </div>
        </div>
      </div>

      {/* SECCIÓN PRINCIPAL DE ESCANEO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* COLUMNA IZQUIERDA: LECTOR CÁMARA Y BUSCADOR (7 COLS) */}
        <div className="lg:col-span-7 space-y-4">
          <Card className="rounded-3xl border-slate-200/80 bg-white shadow-sm overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                  <QrCode size={19} className="text-blue-600" />
                  <span>Escáner de Acceso Casa Club</span>
                </h2>
                <p className="text-xs text-slate-500">{clusterName}</p>
              </div>

              <Button
                type="button"
                onClick={() => (scanning ? stopCamera() : void startCamera())}
                variant={scanning ? 'destructive' : 'default'}
                className={cn(
                  'min-h-[44px] rounded-xl text-xs font-semibold px-4 flex items-center gap-1.5 transition-all shadow-xs',
                  !scanning && 'bg-blue-600 hover:bg-blue-700 text-white'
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

            <CardContent className="p-4 sm:p-5 space-y-4">
              {/* Visor de video de la cámara */}
              <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-950 flex items-center justify-center border border-slate-800">
                <video
                  ref={videoRef}
                  className={cn(
                    'h-full w-full object-cover',
                    !scanning && 'hidden'
                  )}
                  muted
                  playsInline
                />

                {scanning && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="h-48 w-48 sm:h-56 sm:w-56 rounded-2xl border-2 border-emerald-400 border-dashed animate-pulse bg-emerald-400/5" />
                  </div>
                )}

                {!scanning && (
                  <div className="text-center p-6 text-slate-400">
                    <Camera size={40} className="mx-auto text-slate-600 mb-2" />
                    <p className="text-sm font-semibold text-slate-300">
                      Cámara inactiva
                    </p>
                    <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                      Presiona &quot;Activar Cámara&quot; o ingresa el número de casa abajo.
                    </p>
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
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="Número de casa (ej. Casa 02, 2) o código..."
                    className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 min-h-[44px]"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading || !manualInput.trim()}
                  className="min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-5 shadow-xs shrink-0"
                >
                  {loading ? (
                    <RefreshCw size={15} className="animate-spin" />
                  ) : (
                    <span>Validar</span>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* COLUMNA DERECHA: RESULTADO DE VALIDACIÓN (5 COLS) */}
        <div className="lg:col-span-5 space-y-4">
          {result ? (
            <Card
              className={cn(
                'rounded-3xl border-2 shadow-md overflow-hidden transition-all animate-in fade-in zoom-in-95',
                result.valid
                  ? 'border-emerald-500/80 bg-white'
                  : !result.isSolvent
                  ? 'border-rose-500/80 bg-white'
                  : 'border-amber-500/80 bg-white'
              )}
            >
              {/* Cabecera del resultado */}
              <div
                className={cn(
                  'p-5 text-white',
                  result.valid
                    ? 'bg-gradient-to-r from-emerald-700 to-teal-800'
                    : !result.isSolvent
                    ? 'bg-gradient-to-r from-rose-700 to-red-800'
                    : 'bg-gradient-to-r from-amber-600 to-amber-700'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/90">
                    {result.valid
                      ? 'Acceso Permitido'
                      : !result.isSolvent
                      ? 'Acceso Denegado'
                      : 'Atención Requerida'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {result.valid ? (
                      <CheckCircle2 size={20} className="text-white" />
                    ) : !result.isSolvent ? (
                      <XCircle size={20} className="text-white" />
                    ) : (
                      <AlertTriangle size={20} className="text-white" />
                    )}
                  </div>
                </div>

                <h3 className="mt-2 text-2xl font-extrabold tracking-tight">
                  {result.unitNumber || 'Vivienda'}
                </h3>
                <p className="mt-0.5 text-xs text-white/90 font-medium">
                  {result.residentName}
                </p>
              </div>

              {/* Cuerpo del resultado */}
              <CardContent className="p-5 space-y-4">
                {/* Badges de estatus */}
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-xs font-bold rounded-lg px-2.5 py-1',
                      result.isSolvent
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    )}
                  >
                    {result.isSolvent ? '✓ Al corriente' : `Adeudo $${Number(result.currentBalance).toFixed(2)}`}
                  </Badge>

                  <Badge
                    variant="outline"
                    className={cn(
                      'text-xs font-bold rounded-lg px-2.5 py-1',
                      result.hasReservation
                        ? 'border-blue-200 bg-blue-50 text-blue-700'
                        : 'border-amber-200 bg-amber-50 text-amber-700'
                    )}
                  >
                    {result.hasReservation
                      ? '✓ Reservación Confirmada'
                      : 'Sin Reservación Hoy'}
                  </Badge>
                </div>

                {/* Detalles de la reservación (si aplica) */}
                {result.hasReservation && result.reservationDetails && (
                  <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 space-y-2 text-xs">
                    <p className="font-bold text-slate-800 text-sm">
                      {result.reservationDetails.amenityName}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-slate-600">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Clock size={14} className="text-blue-600" />
                        {result.reservationDetails.start_time} - {result.reservationDetails.end_time} hrs
                      </span>
                      <span className="flex items-center gap-1.5 font-medium">
                        <Users size={14} className="text-blue-600" />
                        Aforo: {result.reservationDetails.guests || 'N/A'} pers.
                      </span>
                    </div>
                  </div>
                )}

                {/* Mensaje detallado */}
                <p className="text-xs text-slate-600 font-medium">
                  {result.message}
                </p>

                {/* Feedback de check-in */}
                {feedbackMsg && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800 flex items-center gap-2">
                    <Check size={16} className="text-emerald-600" />
                    <span>{feedbackMsg}</span>
                  </div>
                )}

                {/* Botón de acción Check-in */}
                <div className="pt-2 space-y-2">
                  {result.valid && !checkInDone && (
                    <Button
                      type="button"
                      disabled={checkInLoading}
                      onClick={() => void handleCheckIn(false)}
                      className="w-full min-h-[48px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 active:scale-95 transition-all"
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
                      className="w-full min-h-[48px] rounded-2xl border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 font-bold text-xs shadow-xs flex items-center justify-center gap-2"
                    >
                      <User size={16} />
                      <span>Permitir Ingreso Libre / Walk-in</span>
                    </Button>
                  )}

                  {checkInDone && (
                    <div className="w-full rounded-2xl bg-emerald-100/70 p-3 text-center text-xs font-bold text-emerald-800 border border-emerald-200">
                      ✓ Ingreso confirmado en bitácora
                    </div>
                  )}

                  <Button
                    type="button"
                    variant="ghost"
                    onClick={resetScanner}
                    className="w-full min-h-[40px] text-xs font-semibold text-slate-500 hover:text-slate-800"
                  >
                    Escanear siguiente
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-xs h-full flex flex-col items-center justify-center min-h-[280px]">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-3">
                <QrCode size={26} />
              </div>
              <h3 className="text-base font-bold text-slate-800">
                Esperando escaneo o búsqueda
              </h3>
              <p className="mt-1 text-xs text-slate-400 max-w-xs">
                Apunta la cámara al carnet QR del residente o ingresa su número de casa para consultar reservaciones y solvencia.
              </p>
            </Card>
          )}
        </div>
      </div>

      {/* BITÁCORA DE INGRESOS DE HOY */}
      <Card className="rounded-3xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History size={18} className="text-blue-600" />
            <h3 className="font-bold text-base text-slate-900">
              Bitácora de Check-in de Hoy ({checkIns.length})
            </h3>
          </div>
          <span className="text-xs text-slate-400">Casa Club</span>
        </div>

        <CardContent className="p-0">
          {checkIns.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Aún no se registran ingresos a Casa Club en el turno de hoy.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {checkIns.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
                      <Home size={16} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {item.unitNumber} · {item.residentName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.amenityName} {item.notes ? `(${item.notes})` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg">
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
        </CardContent>
      </Card>
    </div>
  );
}
