'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Car,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Plus,
  QrCode,
  RotateCcw,
  Shield,
  ShieldCheck,
  Trash2,
  Truck,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import {
  createVisitorPass,
  generateResidentDynamicQR,
  revokeVisitorPass,
  type VisitorPassInput,
  type VisitorPassItem,
  type VisitorPassResult,
  type VisitorPassType,
} from './qr';

interface ResidentQrHubProps {
  unitId: string;
  userId: string;
  residentName: string;
  unitNumber: string;
  clusterName: string;
  isSolvent: boolean;
  currentBalance: string;
  initialToken: string;
  initialPasses: VisitorPassItem[];
  defaultTab?: 'carnet' | 'pases';
  openCreateOnMount?: boolean;
}

export function ResidentQrHub({
  unitId,
  userId,
  residentName,
  unitNumber,
  clusterName,
  isSolvent,
  currentBalance,
  initialToken,
  initialPasses,
  defaultTab = 'carnet',
  openCreateOnMount = false,
}: ResidentQrHubProps) {
  // Tab 1 state (Mi Carnet)
  const [token, setToken] = useState(initialToken);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [carnetError, setCarnetError] = useState('');

  // Tab 2 state (Pases de Visita)
  const [passes, setPasses] = useState<VisitorPassItem[]>(initialPasses);
  const [isCreateOpen, setIsCreateOpen] = useState(openCreateOnMount);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Form Fields
  const [visitorName, setVisitorName] = useState('');
  const [visitorType, setVisitorType] = useState<VisitorPassType>('VISITA_SOCIAL');
  const [accessType, setAccessType] = useState<'PEDESTRIAN' | 'VEHICLE'>('PEDESTRIAN');
  const [vehiclePlates, setVehiclePlates] = useState('');
  const [validityType, setValidityType] = useState<'TODAY' | 'CUSTOM'>('TODAY');
  const [validFrom, setValidFrom] = useState('');
  const [validUntil, setValidUntil] = useState('');

  // Preview / Share Modal
  const [activeSharePass, setActiveSharePass] = useState<VisitorPassItem | VisitorPassResult | null>(null);
  const [copied, setCopied] = useState(false);

  // Carnet automatic refresh effect
  useEffect(() => {
    let mounted = true;
    const refresh = async () => {
      try {
        const nextToken = await generateResidentDynamicQR(unitId, userId);
        if (mounted) {
          setToken(nextToken);
          setSecondsLeft(60);
          setCarnetError('');
        }
      } catch (nextError) {
        if (mounted) {
          setCarnetError(
            nextError instanceof Error
              ? nextError.message
              : 'No fue posible actualizar el código.'
          );
        }
      }
    };
    const countdown = window.setInterval(
      () => setSecondsLeft((value) => (value > 0 ? value - 1 : 0)),
      1000
    );
    const refreshTimer = window.setInterval(refresh, 45000);
    return () => {
      mounted = false;
      window.clearInterval(countdown);
      window.clearInterval(refreshTimer);
    };
  }, [unitId, userId]);

  // Handle Pass Creation
  async function handleCreatePass(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    if (!visitorName.trim()) {
      setFormError('Por favor ingresa el nombre del visitante.');
      return;
    }
    if (accessType === 'VEHICLE' && !vehiclePlates.trim()) {
      setFormError('Por favor ingresa las placas del vehículo.');
      return;
    }

    try {
      setIsSubmitting(true);
      const input: VisitorPassInput = {
        unitId,
        visitorName: visitorName.trim(),
        visitorType,
        accessType,
        vehiclePlates: accessType === 'VEHICLE' ? vehiclePlates.trim().toUpperCase() : undefined,
        validityType,
        validFrom: validityType === 'CUSTOM' ? validFrom : undefined,
        validUntil: validityType === 'CUSTOM' ? validUntil : undefined,
      };

      const result = await createVisitorPass(input);

      // Add to local state list
      const newItem: VisitorPassItem = {
        id: result.passId,
        visitorName: result.visitorName,
        visitorType: result.visitorType,
        accessType: result.accessType,
        vehiclePlates: result.vehiclePlates,
        validFrom: result.validFrom,
        validUntil: result.validUntil,
        status: 'ACTIVE',
        statusLabel: 'Activo',
        badgeVariant: 'default',
        passUrl: result.passUrl,
        token: result.token,
        createdAt: new Date().toISOString(),
      };

      setPasses((prev) => [newItem, ...prev]);
      setIsCreateOpen(false);
      resetForm();
      setActiveSharePass(result);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Error al generar el pase.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function resetForm() {
    setVisitorName('');
    setVisitorType('VISITA_SOCIAL');
    setAccessType('PEDESTRIAN');
    setVehiclePlates('');
    setValidityType('TODAY');
    setValidFrom('');
    setValidUntil('');
    setFormError('');
  }

  async function handleRevoke(passId: string) {
    if (!confirm('¿Estás seguro de revocar este pase? El visitante ya no podrá ingresar.')) return;
    const res = await revokeVisitorPass(passId);
    if (res.ok) {
      setPasses((prev) =>
        prev.map((p) =>
          p.id === passId
            ? { ...p, status: 'REVOKED', statusLabel: 'Revocado', badgeVariant: 'destructive' }
            : p
        )
      );
      if (activeSharePass && 'passId' in activeSharePass && activeSharePass.passId === passId) {
        setActiveSharePass(null);
      } else if (activeSharePass && 'id' in activeSharePass && activeSharePass.id === passId) {
        setActiveSharePass(null);
      }
    } else {
      alert(res.message);
    }
  }

  function getFullPassUrl(passUrl: string) {
    if (typeof window === 'undefined') return passUrl;
    return `${window.location.origin}${passUrl}`;
  }

  async function shareViaWhatsApp(pass: VisitorPassItem | VisitorPassResult) {
    const pUrl = getFullPassUrl(pass.passUrl);
    const vName = pass.visitorName;
    const message = `¡Hola ${vName}! Te comparto tu pase de acceso para ${clusterName} (${unitNumber}): ${pUrl}`;

    // 1. Web Share API nativa (móviles / PWA)
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Pase de acceso', text: message, url: pUrl });
        return;
      } catch (err) {
        // El usuario canceló el diálogo nativo: no abrir WhatsApp.
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    // 2. Fallback directo a WhatsApp
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank');
  }

  async function copyPassLink(passUrl: string) {
    try {
      const fullUrl = getFullPassUrl(passUrl);
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      alert('No se pudo copiar el enlace.');
    }
  }

  function downloadPassQr(targetPass: VisitorPassItem | VisitorPassResult) {
    const canvas = document.getElementById('hub-pass-qr-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `Pase-${targetPass.visitorName.replace(/\s+/g, '_')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  const activePassesCount = passes.filter((p) => p.status === 'ACTIVE').length;

  return (
    <main className="min-h-screen bg-transparent p-3 sm:p-6 md:p-8 text-slate-900 dark:text-slate-100 pb-24">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Header con estilo Hallmark & iOS */}
        <div className="text-center">
          <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 liquid-glass-subtle border border-emerald-500/20 text-[11px] font-bold uppercase tracking-[0.2em] text-[#00875a] dark:text-emerald-400 mb-2">
            <span>QoreLiving</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span>Control de Acceso</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Accesos y Pases QR
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400">
            {clusterName} · {unitNumber}
          </p>
        </div>

        {/* Tabs Control tipo cápsula iOS */}
        <Tabs defaultValue={defaultTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 rounded-full liquid-glass p-1.5 border border-white/80 dark:border-white/10 shadow-md min-h-[52px]">
            <TabsTrigger
              value="carnet"
              className="flex items-center justify-center gap-2 rounded-full py-2.5 text-xs sm:text-sm font-bold transition-all data-[state=active]:bg-slate-900 dark:data-[state=active]:bg-white data-[state=active]:text-white dark:data-[state=active]:text-slate-900 data-[state=active]:shadow-sm min-h-[42px] liquid-pill"
            >
              <QrCode size={16} />
              <span>Mi Carnet</span>
            </TabsTrigger>
            <TabsTrigger
              value="pases"
              className="flex items-center justify-center gap-2 rounded-full py-2.5 text-xs sm:text-sm font-bold transition-all data-[state=active]:bg-slate-900 dark:data-[state=active]:bg-white data-[state=active]:text-white dark:data-[state=active]:text-slate-900 data-[state=active]:shadow-sm min-h-[42px] liquid-pill"
            >
              <Users size={16} />
              <span>Pases de Visita</span>
              {activePassesCount > 0 && (
                <span className="ml-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:text-emerald-300 data-[state=active]:bg-white data-[state=active]:text-slate-900">
                  {activePassesCount}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: MI CARNET DIGITAL (APPLE WALLET PASS) */}
          <TabsContent value="carnet" className="mt-6 focus:outline-none">
            <Card className="overflow-hidden rounded-[2.5rem] liquid-glass-elevated border border-white/85 dark:border-white/10 shadow-2xl py-0 gap-0">
              {/* Header Carnet con resplandor especular */}
              <div className="relative overflow-hidden bg-gradient-to-br from-[#0b1b30] via-[#0e2a4a] to-[#005a3c] p-6 text-white">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
                <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-emerald-400/20 blur-2xl" />

                <div className="flex items-center justify-between">
                  <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300 backdrop-blur-md border border-white/15">
                    Carnet Digital de Residente
                  </p>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/25 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200 border border-emerald-400/30">
                    <ShieldCheck size={13} />
                    Personal
                  </span>
                </div>
                <h2 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl text-white">
                  {residentName}
                </h2>
                <p className="mt-0.5 font-semibold text-emerald-100/80 text-xs sm:text-sm">
                  {clusterName} · {unitNumber}
                </p>
              </div>

              {/* Contenido Carnet */}
              <CardContent className="p-6">
                <div
                  role="status"
                  className={cn(
                    'w-full rounded-2xl border p-3.5 text-xs sm:text-sm font-bold shadow-xs text-center flex flex-wrap items-center justify-center gap-1.5 break-words whitespace-normal liquid-pill',
                    isSolvent
                      ? 'border-emerald-500/30 bg-emerald-50/90 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-500/40'
                      : 'border-rose-500/30 bg-rose-50/90 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-500/40'
                  )}
                >
                  {isSolvent
                    ? '● Al corriente · Acceso Autorizado'
                    : `● Acceso Restringido · Adeudo vencido de $${Number(currentBalance).toFixed(2)} MXN`}
                </div>

                {/* Código QR Dinámico en soporte de alto contraste */}
                <div className="mt-5 grid place-items-center rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/60 p-5 sm:p-7 shadow-inner">
                  <div className="rounded-2xl bg-white p-3.5 shadow-md border border-slate-200/90 max-w-full">
                    <QRCodeSVG
                      value={token}
                      size={210}
                      level="M"
                      includeMargin
                      className="h-auto max-w-full"
                    />
                  </div>
                </div>

                {/* Countdown y estatus */}
                <div className="mt-5 text-center">
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5 font-medium">
                    <Clock size={15} className="text-[#00875a] dark:text-emerald-400" />
                    <span>Código dinámico TOTP · Se actualiza en tiempo real</span>
                  </p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 max-w-xs mx-auto">
                    <div
                      className="h-full bg-[#00875a] transition-all duration-1000 ease-linear rounded-full"
                      style={{ width: `${(secondsLeft / 60) * 100}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs font-bold text-slate-400 dark:text-slate-500">
                    Renovación automática en {secondsLeft}s
                  </p>
                  {carnetError && (
                    <p className="mt-3 text-xs font-semibold text-rose-700 dark:text-rose-400 bg-rose-50/90 dark:bg-rose-950/40 p-2.5 rounded-2xl border border-rose-200 dark:border-rose-800">
                      {carnetError}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 2: PASES DE VISITA */}
          <TabsContent value="pases" className="mt-6 focus:outline-none space-y-5">
            {/* Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 rounded-[2rem] liquid-glass-elevated border border-white/80 dark:border-white/10 shadow-md">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  Gestión de Pases de Visita
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Genera accesos temporales para invitados, proveedores o entregas.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => {
                  resetForm();
                  setIsCreateOpen(true);
                }}
                className="min-h-[46px] rounded-full bg-gradient-to-r from-[#00875a] to-[#00a36c] hover:opacity-95 text-white font-bold shadow-md flex items-center justify-center gap-2 px-5 shrink-0 transition-all active:scale-95 liquid-pill"
              >
                <Plus size={18} />
                <span>+ Generar Pase de Visita</span>
              </Button>
            </div>

            {/* Listado de pases */}
            <div className="space-y-3">
              <div className="flex items-center justify-between px-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Pases Registrados ({passes.length})
                </p>
                <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500">
                  {activePassesCount} activos
                </span>
              </div>

              {passes.length === 0 ? (
                <div className="rounded-[2.25rem] border border-dashed border-slate-300/80 dark:border-slate-700 liquid-glass p-8 text-center shadow-xs">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-blue-500/15 border border-blue-400/30 text-blue-700 dark:text-blue-400 mb-3">
                    <Users size={26} />
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Aún no hay pases generados
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                    Crea pases seguros con código QR para que tus visitas ingresen rápido en la caseta.
                  </p>
                  <Button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setIsCreateOpen(true);
                    }}
                    className="mt-4 min-h-[44px] rounded-full bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs px-6 shadow-sm liquid-pill"
                  >
                    <Plus size={16} className="mr-1.5" />
                    <span>Generar Primer Pase</span>
                  </Button>
                </div>
              ) : (
                passes.map((pass) => {
                  const isPassActive = pass.status === 'ACTIVE';
                  const formattedValidUntil = new Date(pass.validUntil).toLocaleString('es-MX', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  });

                  return (
                    <div
                      key={pass.id}
                      className="rounded-[2rem] liquid-glass p-4 sm:p-5 shadow-sm hover:scale-[1.005] hover:shadow-md transition-all border border-white/75 dark:border-white/10"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                              {pass.visitorName}
                            </h3>
                            <Badge
                              variant="outline"
                              className={cn(
                                'text-[10px] font-bold rounded-full px-2.5 py-0.5 liquid-pill',
                                pass.status === 'ACTIVE'
                                  ? 'border-emerald-500/30 bg-emerald-50/80 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : pass.status === 'USED'
                                  ? 'border-blue-500/30 bg-blue-50/80 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
                                  : pass.status === 'REVOKED'
                                  ? 'border-rose-500/30 bg-rose-50/80 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                                  : 'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              )}
                            >
                              {pass.statusLabel}
                            </Badge>
                          </div>

                          <div className="flex items-center gap-2 mt-2 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                            <span className="inline-flex items-center gap-1 rounded-full bg-white/70 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60 px-2.5 py-0.5 font-semibold text-slate-700 dark:text-slate-300">
                              {pass.visitorType === 'DELIVERY' ? (
                                <>
                                  <Truck size={12} /> Delivery
                                </>
                              ) : pass.visitorType === 'PROVEEDOR_SERVICIO' ? (
                                <>
                                  <Shield size={12} /> Proveedor / Servicio
                                </>
                              ) : (
                                <>
                                  <User size={12} /> Visita Social
                                </>
                              )}
                            </span>

                            <span className="inline-flex items-center gap-1 rounded-full bg-white/70 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60 px-2.5 py-0.5 font-semibold text-slate-700 dark:text-slate-300">
                              {pass.accessType === 'VEHICLE' ? (
                                <>
                                  <Car size={12} /> Vehicular {pass.vehiclePlates ? `(${pass.vehiclePlates})` : ''}
                                </>
                              ) : (
                                <>
                                  <UserCheck size={12} /> Peatonal
                                </>
                              )}
                            </span>

                            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-medium">
                              <Clock size={12} /> Vigencia: {formattedValidUntil}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Botones de acción */}
                      <div className="mt-4 pt-3 border-t border-slate-200/50 dark:border-slate-800/60 flex flex-wrap items-center gap-2">
                        {isPassActive && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => shareViaWhatsApp(pass)}
                            className="min-h-[40px] rounded-full bg-[#25D366] hover:bg-[#20ba59] text-white font-bold text-xs px-4 shadow-sm flex items-center gap-1.5 liquid-pill active:scale-95"
                          >
                            <MessageCircle size={15} />
                            <span>WhatsApp</span>
                          </Button>
                        )}

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setActiveSharePass(pass)}
                          className="min-h-[40px] rounded-full border-slate-300/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 font-semibold text-xs text-slate-700 dark:text-slate-300 px-4 hover:bg-white dark:hover:bg-slate-800 flex items-center gap-1.5 liquid-pill"
                        >
                          <QrCode size={15} />
                          <span>Ver QR</span>
                        </Button>

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => copyPassLink(pass.passUrl)}
                          className="min-h-[40px] rounded-full font-semibold text-xs text-slate-600 dark:text-slate-400 px-4 hover:bg-white/60 dark:hover:bg-slate-800/60 flex items-center gap-1.5 liquid-pill"
                        >
                          <Copy size={15} />
                          <span>Copiar Link</span>
                        </Button>

                        {isPassActive && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRevoke(pass.id)}
                            className="min-h-[40px] rounded-full font-semibold text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-700 px-4 ml-auto flex items-center gap-1.5 liquid-pill"
                          >
                            <Trash2 size={15} />
                            <span className="hidden sm:inline">Revocar</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* MODAL: GENERAR PASE DE VISITA (APPLE SHEET) */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-lg rounded-[2.5rem] liquid-glass-elevated border border-white/85 dark:border-white/10 p-6 shadow-2xl backdrop-blur-3xl">
          <DialogHeader className="text-left pr-6">
            <DialogTitle className="text-xl font-extrabold text-slate-900 dark:text-white">
              Generar Pase de Visita
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
              Crea un acceso con código QR seguro para tu vivienda ({unitNumber}).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreatePass} className="space-y-4 mt-2">
            {formError && (
              <div className="rounded-2xl border border-rose-300/70 dark:border-rose-800 bg-rose-50/90 dark:bg-rose-950/40 p-3 text-xs font-semibold text-rose-800 dark:text-rose-300 liquid-glass-subtle">
                {formError}
              </div>
            )}

            {/* Nombre del visitante */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Nombre del Visitante *
              </label>
              <input
                type="text"
                required
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                placeholder="Ej. Juan Pérez"
                className="w-full rounded-2xl liquid-input px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none min-h-[46px]"
              />
            </div>

            {/* Tipo de Visita */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Tipo de Visita
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'VISITA_SOCIAL', label: 'Visita Social', icon: User },
                  { id: 'DELIVERY', label: 'Delivery', icon: Truck },
                  { id: 'PROVEEDOR_SERVICIO', label: 'Servicio / Prov.', icon: Shield },
                ].map((item) => {
                  const Icon = item.icon;
                  const isSelected = visitorType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setVisitorType(item.id as VisitorPassType)}
                      className={cn(
                        'min-h-[48px] rounded-2xl border p-2 text-center text-xs font-bold flex flex-col items-center justify-center gap-1 transition-all liquid-pill',
                        isSelected
                          ? 'border-emerald-500/40 bg-emerald-50/90 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-500/50 shadow-xs'
                          : 'border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                      )}
                    >
                      <Icon size={16} />
                      <span className="truncate w-full">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tipo de Acceso (Peatonal o Vehicular) */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Modalidad de Acceso
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAccessType('PEDESTRIAN')}
                  className={cn(
                    'min-h-[46px] rounded-2xl border p-2.5 text-center text-xs font-bold flex items-center justify-center gap-2 transition-all liquid-pill',
                    accessType === 'PEDESTRIAN'
                      ? 'border-emerald-500/40 bg-emerald-50/90 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-500/50 shadow-xs'
                      : 'border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                  )}
                >
                  <UserCheck size={16} />
                  <span>Peatonal</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAccessType('VEHICLE')}
                  className={cn(
                    'min-h-[46px] rounded-2xl border p-2.5 text-center text-xs font-bold flex items-center justify-center gap-2 transition-all liquid-pill',
                    accessType === 'VEHICLE'
                      ? 'border-emerald-500/40 bg-emerald-50/90 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-500/50 shadow-xs'
                      : 'border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                  )}
                >
                  <Car size={16} />
                  <span>Vehicular</span>
                </button>
              </div>
            </div>

            {/* Placas (si es vehicular) */}
            {accessType === 'VEHICLE' && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Placas del Vehículo *
                </label>
                <input
                  type="text"
                  required
                  value={vehiclePlates}
                  onChange={(e) => setVehiclePlates(e.target.value.toUpperCase())}
                  placeholder="Ej. ABC-123-D"
                  className="w-full rounded-2xl liquid-input px-3.5 py-2.5 text-sm font-bold tracking-wider uppercase text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none min-h-[46px]"
                />
              </div>
            )}

            {/* Vigencia */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Vigencia del Pase
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setValidityType('TODAY')}
                  className={cn(
                    'min-h-[46px] rounded-2xl border p-2.5 text-center text-xs font-bold flex items-center justify-center gap-1.5 transition-all liquid-pill',
                    validityType === 'TODAY'
                      ? 'border-emerald-500/40 bg-emerald-50/90 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-500/50 shadow-xs'
                      : 'border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                  )}
                >
                  <Clock size={15} />
                  <span>Solo hoy (24 hrs)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setValidityType('CUSTOM')}
                  className={cn(
                    'min-h-[46px] rounded-2xl border p-2.5 text-center text-xs font-bold flex items-center justify-center gap-1.5 transition-all liquid-pill',
                    validityType === 'CUSTOM'
                      ? 'border-emerald-500/40 bg-emerald-50/90 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-500/50 shadow-xs'
                      : 'border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                  )}
                >
                  <Calendar size={15} />
                  <span>Fecha específica</span>
                </button>
              </div>

              {/* Si es CUSTOM, campos de fecha */}
              {validityType === 'CUSTOM' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 dark:text-slate-500 mb-0.5">
                      Válido Desde
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={validFrom}
                      onChange={(e) => setValidFrom(e.target.value)}
                      className="w-full rounded-2xl liquid-input px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 dark:text-slate-500 mb-0.5">
                      Válido Hasta
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                      className="w-full rounded-2xl liquid-input px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none min-h-[44px]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Footer Form */}
            <div className="pt-3 flex gap-2 justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateOpen(false)}
                className="min-h-[46px] rounded-full px-5 text-xs font-bold border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 liquid-pill"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[46px] rounded-full bg-gradient-to-r from-[#00875a] to-[#00a36c] hover:opacity-95 text-white px-6 text-xs font-bold shadow-md liquid-pill"
              >
                {isSubmitting ? 'Generando...' : 'Generar Pase'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: COMPARTIR Y VER PASE GENERADO (APPLE SHEET) */}
      <Dialog
        open={!!activeSharePass}
        onOpenChange={(open) => {
          if (!open) setActiveSharePass(null);
        }}
      >
        <DialogContent className="max-w-md rounded-[2.5rem] liquid-glass-elevated border border-white/85 dark:border-white/10 p-6 shadow-2xl backdrop-blur-3xl text-center">
          {activeSharePass && (
            <div className="text-center space-y-4">
              <DialogHeader className="pr-6">
                <DialogTitle className="text-xl font-extrabold text-slate-900 dark:text-white text-center">
                  Pase Digital de Visitante
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 text-center">
                  {clusterName} · {unitNumber}
                </DialogDescription>
              </DialogHeader>

              {/* Tarjeta de Visitante tipo cápsula */}
              <div className="rounded-2xl liquid-glass-subtle p-4 border border-white/60 dark:border-white/10 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Visitante Autorizado
                </p>
                <h4 className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {activeSharePass.visitorName}
                </h4>
                <div className="flex items-center justify-center gap-2 mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {activeSharePass.accessType === 'VEHICLE'
                      ? `Vehicular (${activeSharePass.vehiclePlates || 'N/A'})`
                      : 'Peatonal'}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="font-medium text-slate-500 dark:text-slate-400">
                    Hasta{' '}
                    {new Date(activeSharePass.validUntil).toLocaleString('es-MX', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
              </div>

              {/* QR Code Canvas en superficie blanca pura */}
              <div className="grid place-items-center py-2">
                <div className="rounded-3xl border border-slate-200/90 dark:border-slate-700 bg-white p-4 shadow-md">
                  <QRCodeCanvas
                    id="hub-pass-qr-canvas"
                    value={activeSharePass.token || getFullPassUrl(activeSharePass.passUrl)}
                    size={210}
                    level="L"
                    includeMargin
                  />
                </div>
                <p className="mt-2.5 text-[11px] font-bold text-slate-400 dark:text-slate-500">
                  Código listo para escanear en caseta de seguridad
                </p>
              </div>

              {/* Botones de Compartir */}
              <div className="space-y-2 pt-1">
                {/* Botón WhatsApp Destacado */}
                <Button
                  type="button"
                  onClick={() => shareViaWhatsApp(activeSharePass)}
                  className="w-full min-h-[48px] rounded-full bg-[#25D366] hover:bg-[#20ba59] text-white font-bold shadow-md flex items-center justify-center gap-2 text-sm transition-all active:scale-95 liquid-pill"
                >
                  <MessageCircle size={18} />
                  <span>Compartir por WhatsApp</span>
                </Button>

                {/* Botón Copiar Enlace y Descargar */}
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => copyPassLink(activeSharePass.passUrl)}
                    className="min-h-[44px] rounded-full border-slate-300/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1.5 liquid-pill hover:bg-white dark:hover:bg-slate-800"
                  >
                    {copied ? (
                      <>
                        <Check size={15} className="text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold">¡Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={15} />
                        <span>Copiar Enlace</span>
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => downloadPassQr(activeSharePass)}
                    className="min-h-[44px] rounded-full border-slate-300/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1.5 liquid-pill hover:bg-white dark:hover:bg-slate-800"
                  >
                    <Download size={15} />
                    <span>Descargar QR</span>
                  </Button>
                </div>
              </div>

              {/* Botón Cerrar */}
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveSharePass(null)}
                className="w-full min-h-[44px] text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 rounded-full liquid-pill"
              >
                Cerrar
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
