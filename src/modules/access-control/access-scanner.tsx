'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CarFront,
  Check,
  CheckCircle2,
  Clock,
  Home,
  Loader2,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { verifyAccessQR, verifyVisitorPass } from './qr';
import { normalizeScannedQrPayload } from './qr-utils';

export type GateLane = 'ALL' | 'RESIDENTS' | 'VISITORS' | 'DELIVERY';

export type AccessScanResult = {
  allowed: boolean;
  type: 'RESIDENT' | 'VISITOR' | 'VEHICLE' | 'RESTRICTED';
  title: string;
  unitNumber?: string;
  personName?: string;
  vehiclePlates?: string;
  details?: string;
  solvencyStatus?: 'SOLVENT' | 'DEBT';
  balance?: string;
  passType?: string;
  reason?: string;
};

export function AccessScanner({
  expectedClusterId,
  heading = 'Escáner de Acceso y Vigilancia',
}: {
  expectedClusterId: string;
  heading?: string;
}) {
  const scannerContainerId = 'gate-access-qr-reader';
  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const isScanningLock = useRef<boolean>(false);

  const [activeLane, setActiveLane] = useState<GateLane>('ALL');
  const [tokenInput, setTokenInput] = useState('');
  const [result, setResult] = useState<AccessScanResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [validatingText, setValidatingText] = useState(false);
  const [gateActionStatus, setGateActionStatus] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  async function validate(value: string) {
    const clean = normalizeScannedQrPayload(value);
    if (!clean) return;

    try {
      setLoading(true);
      setValidatingText(true);
      setGateActionStatus(null);
      setCameraError(null);

      // Feedback háptico inmediato en móviles (iOS Safari / Android)
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(100);
        } catch {}
      }

      // 1. Probar como QR de Residente
      try {
        const resident = await verifyAccessQR(clean, expectedClusterId);
        if (resident.isValid) {
          setResult({
            allowed: true,
            type: 'RESIDENT',
            title: 'ACCESO PERMITIDO · RESIDENTE',
            unitNumber: resident.unitNumber,
            personName: resident.residentName,
            solvencyStatus: 'SOLVENT',
            details: 'Titular de vivienda al corriente con aportaciones.',
          });
          return;
        } else if (resident.reason && !resident.reason.includes('no pertenece')) {
          setResult({
            allowed: false,
            type: 'RESTRICTED',
            title: 'ATENCIÓN REQUERIDA · RESIDENTE',
            unitNumber: resident.unitNumber || 'Vivienda',
            personName: resident.residentName || 'Residente',
            solvencyStatus: 'DEBT',
            balance: resident.currentBalance,
            reason: resident.reason,
          });
          return;
        }
      } catch {
        // Fallback a pase de visitante
      }

      // 2. Probar como Pase de Visitante
      const visitor = await verifyVisitorPass(clean, expectedClusterId);
      if (visitor.isValid) {
        const isVehicle = visitor.accessType === 'VEHICLE';
        setResult({
          allowed: true,
          type: isVehicle ? 'VEHICLE' : 'VISITOR',
          title: isVehicle ? 'PASE VÁLIDO · ACCESO VEHICULAR' : 'PASE VÁLIDO · ACCESO PEATONAL',
          unitNumber: visitor.unitNumber,
          personName: visitor.visitorName,
          vehiclePlates: visitor.accessType === 'VEHICLE' ? undefined : undefined,
          passType: visitor.visitorType,
          details: `Autorizado por: ${visitor.residentName || 'Residente'} (${visitor.unitNumber})`,
        });
        return;
      }

      // 3. Si no fue válido ninguno
      setResult({
        allowed: false,
        type: 'RESTRICTED',
        title: 'ACCESO RESTRINGIDO (403)',
        reason: visitor.reason || 'Código QR no reconocido o fuera de vigencia.',
      });
    } catch (error) {
      setResult({
        allowed: false,
        type: 'RESTRICTED',
        title: 'ERROR DE VALIDACIÓN',
        reason: error instanceof Error ? error.message : 'Código inválido o expirado.',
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
        console.warn('Error al detener cámara de caseta:', err);
      }
      html5QrCodeRef.current = null;
    }
    setScanning(false);
    isScanningLock.current = false;
  }

  async function startCamera() {
    setResult(null);
    setGateActionStatus(null);
    setCameraError(null);
    isScanningLock.current = false;

    // Asegurar que cualquier escáner previo esté limpio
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

          // Vibración háptica instantánea
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
              navigator.vibrate(100);
            } catch {}
          }

          setTokenInput(decodedText);
          await stopCamera();
          await validate(decodedText);
        },
        () => {
          // Frame no QR detectado (no-op para evitar spam de consola)
        }
      );
    } catch (err) {
      console.warn('Error al activar cámara de vigilancia:', err);
      setCameraError(
        err instanceof Error
          ? err.message
          : 'No se pudo acceder a la cámara. Verifica los permisos del navegador.'
      );
      setScanning(false);
      isScanningLock.current = false;
    }
  }

  function handleOpenGate() {
    setGateActionStatus('Pluma abierta / Acceso concedido con éxito.');
    setTimeout(() => {
      setResult(null);
      setGateActionStatus(null);
      setTokenInput('');
      isScanningLock.current = false;
      void startCamera();
    }, 2800);
  }

  function handleDenyAccess() {
    setGateActionStatus('Ingreso denegado registrado en bitácora.');
    setTimeout(() => {
      setResult(null);
      setGateActionStatus(null);
      setTokenInput('');
      isScanningLock.current = false;
      void startCamera();
    }, 2800);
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

  return (
    <div className="space-y-4 md:space-y-6">
      {/* 1. SELECTOR DE CARRIL / ESTADO DE CASETA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between liquid-glass rounded-[2rem] p-4">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
              Caseta Principal · Monitoreo en Vivo
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 pl-5">
            Registro de ingresos vehiculares y peatonales en tiempo real
          </p>
        </div>

        {/* Carril activo */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveLane('ALL')}
            className={cn(
              'liquid-pill px-3.5 py-2 text-xs font-semibold transition-all min-h-[40px] text-center',
              activeLane === 'ALL'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'bg-white/60 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/20 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            Todos los Carriles
          </button>
          <button
            type="button"
            onClick={() => setActiveLane('RESIDENTS')}
            className={cn(
              'liquid-pill px-3.5 py-2 text-xs font-semibold transition-all min-h-[40px] text-center',
              activeLane === 'RESIDENTS'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white/60 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/20 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            Residentes
          </button>
          <button
            type="button"
            onClick={() => setActiveLane('VISITORS')}
            className={cn(
              'liquid-pill px-3.5 py-2 text-xs font-semibold transition-all min-h-[40px] text-center',
              activeLane === 'VISITORS'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white/60 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/20 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            Visitas
          </button>
          <button
            type="button"
            onClick={() => setActiveLane('DELIVERY')}
            className={cn(
              'liquid-pill px-3.5 py-2 text-xs font-semibold transition-all min-h-[40px] text-center',
              activeLane === 'DELIVERY'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-white/60 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/20 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            Paquetería
          </button>
        </div>
      </div>

      {/* 2. DISPOSICIÓN PRINCIPAL: VERTICAL EN MÓVIL (< md) */}
      <div className="flex flex-col md:grid md:grid-cols-12 gap-4 md:gap-6 w-full">
        {/* COLUMNA CÁMARA Y CONTROLES (7 COLS EN DESKTOP) */}
        <div className="w-full md:col-span-7 space-y-4">
          <div className="liquid-glass-elevated rounded-[2.25rem] overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-white/20 dark:border-white/10 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck size={19} className="text-blue-600 dark:text-blue-400" />
                  <span>{heading}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Alinea el código QR del carnet digital o pase de visita
                </p>
              </div>

              {/* Botón Toggle Cámara */}
              <Button
                type="button"
                onClick={() => (scanning ? void stopCamera() : void startCamera())}
                variant={scanning ? 'destructive' : 'default'}
                className={cn(
                  'liquid-pill min-h-[44px] text-xs font-semibold px-4 flex items-center gap-1.5 transition-all shadow-xs cursor-pointer',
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

            <div className="p-4 sm:p-5 space-y-4">
              {/* Contenedor Html5Qrcode Centralizado */}
              <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-950 flex items-center justify-center border border-slate-800">
                {/* DIV donde se monta el motor html5-qrcode */}
                <div
                  id={scannerContainerId}
                  className={cn('w-full h-full object-cover', !scanning && 'hidden')}
                />

                {/* Overlay de Validación Inmediata */}
                {validatingText && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/85 backdrop-blur-sm text-white space-y-2 animate-in fade-in">
                    <Loader2 size={36} className="animate-spin text-emerald-400" />
                    <p className="text-sm font-bold tracking-wide">Validando código QR…</p>
                    <p className="text-xs text-slate-400">Consultando solvencia y permisos en vivo</p>
                  </div>
                )}

                {/* Viewfinder estético cuando está escaneando */}
                {scanning && !validatingText && (
                  <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                    <div className="relative h-44 w-44 sm:h-56 sm:w-56 rounded-2xl border-2 border-emerald-400 border-dashed animate-pulse bg-emerald-400/10">
                      <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-emerald-400 rounded-tl-lg" />
                      <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-emerald-400 rounded-tr-lg" />
                      <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-emerald-400 rounded-bl-lg" />
                      <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-emerald-400 rounded-br-lg" />
                    </div>
                  </div>
                )}

                {/* Estado inactivo */}
                {!scanning && !validatingText && (
                  <div className="text-center p-6 text-slate-400">
                    <Camera size={44} className="mx-auto text-slate-600 mb-2" />
                    <p className="text-sm font-semibold text-slate-300">
                      Cámara en pausa
                    </p>
                    {cameraError ? (
                      <p className="text-xs text-rose-400 mt-1 max-w-xs mx-auto font-medium">
                        {cameraError}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                        Toca &quot;Activar Cámara&quot; o usa el buscador manual de abajo para placas o número de casa.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Formulario de búsqueda manual por número de casa, placas o token */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void validate(tokenInput);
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
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="Número de casa (ej. Casa 01), placa o token..."
                    className="liquid-input w-full pl-9 pr-3.5 py-2.5 text-base md:text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 min-h-[44px]"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading || !tokenInput.trim()}
                  className="liquid-pill min-h-[44px] px-5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs cursor-pointer dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-100"
                >
                  {loading ? 'Verificando…' : 'Validar'}
                </Button>
              </form>
            </div>
          </div>
        </div>

        {/* COLUMNA TARJETAS DE ESTADO (5 COLS EN DESKTOP / APILADAS EN MÓVIL) */}
        <div className="w-full md:col-span-5 space-y-4">
          {result ? (
            <div
              className={cn(
                'liquid-glass-elevated rounded-[2.25rem] overflow-hidden transition-all animate-in fade-in zoom-in-95',
                result.allowed
                  ? 'border-emerald-500/80'
                  : 'border-rose-500/80'
              )}
            >
              {/* Cabecera del Estado */}
              <div
                className={cn(
                  'p-5 text-white',
                  result.allowed
                    ? result.type === 'VEHICLE'
                      ? 'bg-gradient-to-r from-blue-700 to-indigo-800'
                      : 'bg-gradient-to-r from-emerald-700 to-teal-800'
                    : 'bg-gradient-to-r from-rose-700 to-red-800'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/90">
                    {result.title}
                  </span>
                  {result.allowed ? (
                    <CheckCircle2 size={22} className="text-white shrink-0" />
                  ) : (
                    <XCircle size={22} className="text-white shrink-0" />
                  )}
                </div>

                <h3 className="mt-2 text-2xl font-extrabold tracking-tight">
                  {result.unitNumber || (result.allowed ? 'Pase de Visita' : 'Acceso Denegado')}
                </h3>
                {result.personName && (
                  <p className="mt-0.5 text-xs text-white/90 font-medium">
                    {result.personName}
                  </p>
                )}
              </div>

              {/* Cuerpo de la Tarjeta */}
              <div className="p-5 space-y-4">
                {/* Badges de Estado */}
                <div className="flex flex-wrap items-center gap-2">
                  {result.type === 'RESIDENT' && (
                    <Badge
                      variant="outline"
                      className="border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold rounded-lg px-2.5 py-1"
                    >
                      ✓ Residente al Corriente
                    </Badge>
                  )}

                  {result.type === 'VISITOR' && (
                    <Badge
                      variant="outline"
                      className="border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 text-xs font-bold rounded-lg px-2.5 py-1"
                    >
                      ✓ Visita Aprobada
                    </Badge>
                  )}

                  {result.type === 'VEHICLE' && (
                    <Badge
                      variant="outline"
                      className="border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-xs font-bold rounded-lg px-2.5 py-1"
                    >
                      ✓ Vehículo Autorizado
                    </Badge>
                  )}

                  {result.type === 'RESTRICTED' && (
                    <Badge
                      variant="outline"
                      className="border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-bold rounded-lg px-2.5 py-1"
                    >
                      × Restringido
                    </Badge>
                  )}

                  {result.balance && Number(result.balance) > 0 && (
                    <Badge
                      variant="outline"
                      className="border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-bold rounded-lg px-2.5 py-1"
                    >
                      Adeudo: ${Number(result.balance).toFixed(2)} MXN
                    </Badge>
                  )}
                </div>

                {/* Detalles complementarios */}
                {result.details && (
                  <div className="liquid-glass-subtle rounded-2xl p-3.5 text-xs text-slate-700 dark:text-slate-300">
                    <p className="font-semibold">{result.details}</p>
                  </div>
                )}

                {/* Motivo de restricción si fue denegado */}
                {!result.allowed && result.reason && (
                  <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-500/10 p-3.5 text-xs text-rose-800 dark:text-rose-300 space-y-1">
                    <p className="font-bold">Motivo de restricción:</p>
                    <p className="leading-relaxed">{result.reason}</p>
                  </div>
                )}

                {/* Mensaje de acción de pluma */}
                {gateActionStatus && (
                  <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-3 text-center text-xs font-bold text-emerald-800 dark:text-emerald-300 animate-in fade-in">
                    {gateActionStatus}
                  </div>
                )}

                {/* BOTONES TÁCTILES GRANDES (min-h-[48px]) */}
                <div className="space-y-2 pt-2">
                  {result.allowed ? (
                    <Button
                      type="button"
                      onClick={handleOpenGate}
                      className="liquid-pill w-full min-h-[48px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Check size={18} />
                      <span>Permitir Acceso · Abrir Pluma</span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      onClick={handleDenyAccess}
                      variant="destructive"
                      className="liquid-pill w-full min-h-[48px] font-bold text-sm shadow-md transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <XCircle size={18} />
                      <span>Denegar Acceso / Retener</span>
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setResult(null);
                      setTokenInput('');
                      setGateActionStatus(null);
                      isScanningLock.current = false;
                      void startCamera();
                    }}
                    className="liquid-pill w-full min-h-[44px] text-xs font-semibold border-slate-200 dark:border-slate-700 bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 dark:text-slate-100 cursor-pointer"
                  >
                    Escanear Siguiente Código
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            /* Tarjeta vacía en espera (Diseño cuadrado) */
            <div className="liquid-glass rounded-[2.25rem] p-6 sm:p-8 text-center text-slate-800 dark:text-slate-100 shadow-xs h-full flex flex-col items-center justify-center min-h-[280px]">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 mb-3">
                <QrCode size={26} />
              </div>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                Esperando Lectura en Caseta
              </h3>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-400 max-w-xs leading-relaxed">
                Apunta la cámara al código QR del carnet digital o busca por placa/número de casa para autorizar el ingreso.
              </p>
            </div>
          )}

          {/* TARJETAS DE ESTADO RÁPIDO EN CUADRÍCULA COMPACTA 2X2 */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 w-full">
            <div className="w-full liquid-glass-subtle rounded-2xl p-3 sm:p-4 shadow-xs flex flex-col justify-between gap-2 min-h-[88px] sm:min-h-[96px]">
              <div className="flex items-center justify-between w-full">
                <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold text-xs">
                  <Check size={16} />
                </span>
                <span className="inline-flex items-center rounded-full bg-emerald-500/10 dark:bg-emerald-500/20 px-2 py-0.5 text-[9px] sm:text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  Habilitado
                </span>
              </div>
              <div>
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400">Pases Válidos</p>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">Automático</p>
              </div>
            </div>

            <div className="w-full liquid-glass-subtle rounded-2xl p-3 sm:p-4 shadow-xs flex flex-col justify-between gap-2 min-h-[88px] sm:min-h-[96px]">
              <div className="flex items-center justify-between w-full">
                <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 font-bold text-xs">
                  <CarFront size={16} />
                </span>
                <span className="inline-flex items-center rounded-full bg-blue-500/10 dark:bg-blue-500/20 px-2 py-0.5 text-[9px] sm:text-[10px] font-bold text-blue-700 dark:text-blue-300">
                  Pluma
                </span>
              </div>
              <div>
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400">Vehículos</p>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">Control Carril</p>
              </div>
            </div>

            <div className="w-full liquid-glass-subtle rounded-2xl p-3 sm:p-4 shadow-xs flex flex-col justify-between gap-2 min-h-[88px] sm:min-h-[96px]">
              <div className="flex items-center justify-between w-full">
                <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold text-xs">
                  <Home size={16} />
                </span>
                <span className="inline-flex items-center rounded-full bg-indigo-500/10 dark:bg-indigo-500/20 px-2 py-0.5 text-[9px] sm:text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                  Carnet QR
                </span>
              </div>
              <div>
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400">Residentes</p>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">Solvencia en Vivo</p>
              </div>
            </div>

            <div className="w-full liquid-glass-subtle rounded-2xl p-3 sm:p-4 shadow-xs flex flex-col justify-between gap-2 min-h-[88px] sm:min-h-[96px]">
              <div className="flex items-center justify-between w-full">
                <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold text-xs">
                  <AlertTriangle size={16} />
                </span>
                <span className="inline-flex items-center rounded-full bg-amber-500/10 dark:bg-amber-500/20 px-2 py-0.5 text-[9px] sm:text-[10px] font-bold text-amber-700 dark:text-amber-300">
                  Retención
                </span>
              </div>
              <div>
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400">Atención Req.</p>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">Con Adeudo</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
