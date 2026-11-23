'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  DollarSign,
  Loader2,
  Phone,
  Receipt,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { QoreLogo } from '@/components/ui/qore-logo';

interface ClusterSettingsData {
  clusterId?: string;
  clusterName: string;
  developmentName: string;
  totalHousesInCluster: number;
  maintenanceFee: string;
  dueDay: number;
  graceDays?: number | null;
  adminPhone?: string | null;
  guardPhone?: string | null;
  issuerName?: string | null;
  managerName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  address?: string | null;
  receiptPrefix?: string | null;
}

export function ClusterSettingsTabs({
  settings,
  saveAction,
}: {
  settings: ClusterSettingsData;
  saveAction: (formData: FormData) => Promise<{ ok: boolean; message: string } | void>;
}) {
  const [activeTab, setActiveTab] = useState<'COBRANZA' | 'CONTACTOS' | 'RECIBO'>('COBRANZA');
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const router = useRouter();

  // Estados en vivo para el Live Receipt Preview
  const [clusterName, setClusterName] = useState(settings.clusterName);
  const [developmentName, setDevelopmentName] = useState(settings.developmentName);
  const [maintenanceFee, setMaintenanceFee] = useState(settings.maintenanceFee || '850.00');
  const [dueDay, setDueDay] = useState(settings.dueDay || 10);
  const [graceDays, setGraceDays] = useState(settings.graceDays ?? 0);
  const [totalHouses, setTotalHouses] = useState(settings.totalHousesInCluster || 30);
  const [adminPhone, setAdminPhone] = useState(settings.adminPhone || '55 8765 4321');
  const [guardPhone, setGuardPhone] = useState(settings.guardPhone || '55 1122 3344');
  const [issuerName, setIssuerName] = useState(
    settings.issuerName || `Administración ${settings.clusterName}`
  );
  const [managerName, setManagerName] = useState(settings.managerName || 'Administración Local');
  const [receiptPrefix, setReceiptPrefix] = useState(settings.receiptPrefix || 'REC-S18-');
  const [contactEmail, setContactEmail] = useState(
    settings.contactEmail || 'administracion@senderos18.com'
  );
  const [contactPhone, setContactPhone] = useState(settings.contactPhone || '55 8765 4321');
  const [address, setAddress] = useState(
    settings.address || `${settings.developmentName}, Estado de México`
  );

  const formattedFee = (parseFloat(maintenanceFee) || 0).toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const previewFolio = `${receiptPrefix || 'REC-'}${new Date().getFullYear()}-000142`;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);

    if (!clusterName.trim()) {
      setActiveTab('COBRANZA');
      setFeedback({ type: 'error', message: 'El nombre de la privada es obligatorio.' });
      return;
    }
    if (!developmentName.trim()) {
      setActiveTab('COBRANZA');
      setFeedback({ type: 'error', message: 'El nombre del desarrollo es obligatorio.' });
      return;
    }
    const feeNum = parseFloat(maintenanceFee);
    if (!maintenanceFee || isNaN(feeNum) || feeNum <= 0) {
      setActiveTab('COBRANZA');
      setFeedback({ type: 'error', message: 'La cuota ordinaria mensual debe ser un monto mayor a 0.' });
      return;
    }
    if (!totalHouses || totalHouses < 1) {
      setActiveTab('COBRANZA');
      setFeedback({ type: 'error', message: 'El total de casas debe ser al menos 1.' });
      return;
    }
    if (!dueDay || dueDay < 1 || dueDay > 28) {
      setActiveTab('COBRANZA');
      setFeedback({ type: 'error', message: 'El día de vencimiento debe estar entre 1 y 28 de cada mes.' });
      return;
    }
    if (!issuerName.trim()) {
      setActiveTab('RECIBO');
      setFeedback({ type: 'error', message: 'La razón social / asociación emisora es obligatoria.' });
      return;
    }
    if (!receiptPrefix.trim()) {
      setActiveTab('RECIBO');
      setFeedback({ type: 'error', message: 'El prefijo del recibo es obligatorio (ej. REC-S18-).' });
      return;
    }

    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        const res = await saveAction(formData);
        setFeedback({
          type: 'success',
          message:
            res && typeof res === 'object' && 'message' in res && res.message
              ? res.message
              : 'Parámetros de la privada guardados correctamente.',
        });
        router.refresh();
      } catch (err) {
        setFeedback({
          type: 'error',
          message: err instanceof Error ? err.message : 'Error al guardar los parámetros de la privada.',
        });
      }
    });
  };

  return (
    <form id="cluster-settings-form" onSubmit={handleSubmit} noValidate className="space-y-6">
      <input type="hidden" name="clusterId" value={settings.clusterId || ''} />

      {/* FEEDBACK VISUAL INMEDIATO */}
      {feedback && (
        <div
          className={`flex items-center gap-3 rounded-2xl p-4 text-xs font-semibold animate-in fade-in slide-in-from-top-1 duration-200 border ${
            feedback.type === 'success'
              ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 shadow-sm'
              : 'border-rose-200 dark:border-rose-500/30 bg-rose-50/90 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 shadow-sm'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle size={18} className="text-rose-600 dark:text-rose-400 shrink-0" />
          )}
          <span className="flex-1">{feedback.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* =========================================================================
            COLUMNA IZQUIERDA: PESTAÑAS Y FORMULARIO (7 COLS EN DESKTOP)
           ========================================================================= */}
        <div className="lg:col-span-7 space-y-5">
          {/* BARRA DE PESTAÑAS SEGMENTADAS LIQUID GLASS */}
          <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-full bg-slate-200/70 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 backdrop-blur-xl w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab('COBRANZA')}
              className={`flex-1 sm:flex-none min-h-[38px] inline-flex items-center justify-center gap-2 rounded-full px-4 text-xs transition-all cursor-pointer ${
                activeTab === 'COBRANZA'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-bold'
                  : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 font-medium'
              }`}
            >
              <DollarSign size={14} />
              <span>Cobranza y Cuotas</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('CONTACTOS')}
              className={`flex-1 sm:flex-none min-h-[38px] inline-flex items-center justify-center gap-2 rounded-full px-4 text-xs transition-all cursor-pointer ${
                activeTab === 'CONTACTOS'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-bold'
                  : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 font-medium'
              }`}
            >
              <Phone size={14} />
              <span>Contactos y Caseta</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('RECIBO')}
              className={`flex-1 sm:flex-none min-h-[38px] inline-flex items-center justify-center gap-2 rounded-full px-4 text-xs transition-all cursor-pointer ${
                activeTab === 'RECIBO'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-bold'
                  : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 font-medium'
              }`}
            >
              <Receipt size={14} />
              <span>Identidad del Recibo</span>
            </button>
          </div>

          {/* CONTENIDO PESTAÑA 1: COBRANZA Y CUOTAS (SIEMPRE MONTADA EN EL DOM) */}
          <div
            className={`liquid-glass rounded-[2.25rem] p-6 md:p-8 shadow-sm border border-white/70 dark:border-white/10 space-y-5 animate-in fade-in duration-200 ${
              activeTab === 'COBRANZA' ? 'block' : 'hidden'
            }`}
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-200/50 dark:border-white/10">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-blue-500/15 dark:bg-blue-500/20 text-blue-700 dark:text-blue-400 border border-blue-500/25 shadow-2xs">
                <DollarSign size={20} />
              </span>
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Reglas de Cobranza y Capacidad
                </h2>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Cuotas ordinarias, vencimientos y viviendas proyectadas.
                </p>
              </div>
            </div>

            <div className="grid gap-4.5 sm:grid-cols-2">
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Nombre de la privada / clúster *
                <input
                  name="clusterName"
                  value={clusterName}
                  onChange={(e) => setClusterName(e.target.value)}
                  className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 dark:text-white shadow-2xs"
                />
              </label>

              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Desarrollo / Fraccionamiento *
                <input
                  name="developmentName"
                  value={developmentName}
                  onChange={(e) => setDevelopmentName(e.target.value)}
                  className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 dark:text-white shadow-2xs"
                />
              </label>

              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Cuota ordinaria mensual ($ MXN) *
                <input
                  type="number"
                  step="0.01"
                  name="maintenanceFee"
                  value={maintenanceFee}
                  onChange={(e) => setMaintenanceFee(e.target.value)}
                  className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-black text-slate-900 dark:text-white shadow-2xs"
                />
                <span className="mt-1 block text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  Monto base generado para cada casa habitada
                </span>
              </label>

              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Total de casas / lotes en privada *
                <input
                  type="number"
                  min="1"
                  max="5000"
                  name="totalHousesInCluster"
                  value={totalHouses}
                  onChange={(e) => setTotalHouses(parseInt(e.target.value, 10) || 1)}
                  className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-black text-slate-900 dark:text-white shadow-2xs"
                />
                <span className="mt-1 block text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  Capacidad máxima proyectada para porcentaje de ocupación
                </span>
              </label>

              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Día de vencimiento de cuota *
                <input
                  type="number"
                  min="1"
                  max="28"
                  name="dueDay"
                  value={dueDay}
                  onChange={(e) => setDueDay(parseInt(e.target.value, 10) || 1)}
                  className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-bold text-slate-900 dark:text-white shadow-2xs"
                />
                <span className="mt-1 block text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  Día límite de pago cada mes (1 al 28)
                </span>
              </label>

              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Días de gracia antes de morosidad
                <input
                  type="number"
                  min="0"
                  max="30"
                  name="graceDays"
                  value={graceDays}
                  onChange={(e) => setGraceDays(parseInt(e.target.value, 10) || 0)}
                  className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-bold text-slate-900 dark:text-white shadow-2xs"
                />
                <span className="mt-1 block text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  Margen adicional antes de marcar como cuota vencida
                </span>
              </label>
            </div>
          </div>

          {/* CONTENIDO PESTAÑA 2: CONTACTOS Y CASETA (SIEMPRE MONTADA EN EL DOM) */}
          <div
            className={`liquid-glass rounded-[2.25rem] p-6 md:p-8 shadow-sm border border-white/70 dark:border-white/10 space-y-5 animate-in fade-in duration-200 ${
              activeTab === 'CONTACTOS' ? 'block' : 'hidden'
            }`}
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-200/50 dark:border-white/10">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 shadow-2xs">
                <Phone size={20} />
              </span>
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Canales de Atención y Seguridad
                </h2>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Líneas directas disponibles en la app del residente.
                </p>
              </div>
            </div>

            <div className="grid gap-4.5 sm:grid-cols-2">
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Teléfono de Administración (WhatsApp)
                <input
                  type="tel"
                  name="adminPhone"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  placeholder="55 0000 0000"
                  className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 dark:text-white shadow-2xs"
                />
              </label>

              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Teléfono directo de Caseta de Vigilancia
                <input
                  type="tel"
                  name="guardPhone"
                  value={guardPhone}
                  onChange={(e) => setGuardPhone(e.target.value)}
                  placeholder="55 0000 0000"
                  className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 dark:text-white shadow-2xs"
                />
              </label>
            </div>

            {/* Acceso directo a gestión del equipo operativo */}
            <div className="rounded-2xl border border-blue-500/20 bg-blue-500/10 dark:bg-blue-500/15 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-white shrink-0 shadow-xs">
                  <ShieldCheck size={20} />
                </span>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Equipo Operativo de la Privada
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Administra altas de guardias de caseta y personal de casa club con reset de contraseñas.
                  </p>
                </div>
              </div>
              <Link
                href="/admin/equipo"
                className="liquid-pill inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 shadow-xs shrink-0"
              >
                Gestionar Personal <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>

          {/* CONTENIDO PESTAÑA 3: IDENTIDAD DEL RECIBO OFICIAL (SIEMPRE MONTADA EN EL DOM) */}
          <div
            className={`liquid-glass rounded-[2.25rem] p-6 md:p-8 shadow-sm border border-white/70 dark:border-white/10 space-y-5 animate-in fade-in duration-200 ${
              activeTab === 'RECIBO' ? 'block' : 'hidden'
            }`}
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-200/50 dark:border-white/10">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-amber-500/15 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/25 shadow-2xs">
                <Receipt size={20} />
              </span>
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Identidad del Recibo Oficial
                </h2>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Datos del emisor impresos en cada comprobante con validación QR.
                </p>
              </div>
            </div>

            <div className="grid gap-4.5 sm:grid-cols-2">
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 sm:col-span-2">
                Razón Social / Asociación o Administración Emisora *
                <input
                  name="issuerName"
                  value={issuerName}
                  onChange={(e) => setIssuerName(e.target.value)}
                  placeholder="Ej. Administración Condominal Senderos Mz 18 Lt 1"
                  className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-bold text-slate-900 dark:text-white shadow-2xs"
                />
              </label>

              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Responsable de Emisión / Tesorero
                <input
                  name="managerName"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  placeholder="Ej. Lic. Roberto González"
                  className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 dark:text-white shadow-2xs"
                />
              </label>

              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Prefijo / Serie del Recibo *
                <input
                  name="receiptPrefix"
                  value={receiptPrefix}
                  onChange={(e) => setReceiptPrefix(e.target.value)}
                  placeholder="Ej. REC-S18-"
                  className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-mono font-black text-blue-900 dark:text-blue-400 shadow-2xs"
                />
              </label>

              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Correo Electrónico Oficial de Cobranza
                <input
                  type="email"
                  name="contactEmail"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 dark:text-white shadow-2xs"
                />
              </label>

              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Teléfono Oficial de Cobranza
                <input
                  type="tel"
                  name="contactPhone"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 dark:text-white shadow-2xs"
                />
              </label>

              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 sm:col-span-2">
                Dirección / Ubicación del Fraccionamiento
                <input
                  name="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Calle, Número, Colonia, Municipio, Estado"
                  className="liquid-input mt-1.5 flex min-h-[46px] w-full rounded-2xl px-4 text-sm font-semibold text-slate-900 dark:text-white shadow-2xs"
                />
              </label>
            </div>
          </div>

          {/* BOTÓN GUARDAR PARÁMETROS */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-3 border-t border-slate-200/50 dark:border-white/10">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Los cambios impactarán en la emisión de cuotas, recibos oficiales y canales de atención.
            </div>
            <Button
              type="submit"
              form="cluster-settings-form"
              disabled={isPending}
              className="min-h-[48px] w-full sm:w-auto gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-8 font-black text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 active:scale-95 transition-all cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {isPending ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  <span>Guardando parámetros...</span>
                </>
              ) : (
                <>
                  <Save size={17} />
                  <span>Guardar Parámetros</span>
                </>
              )}
            </Button>
          </div>
        </div>

        {/* =========================================================================
            COLUMNA DERECHA: LIVE RECEIPT PREVIEW (DESKTOP LIVE PREVIEW - 5 COLS)
           ========================================================================= */}
        <aside className="lg:col-span-5 space-y-3 sticky top-20">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Receipt size={14} className="text-blue-600 dark:text-blue-400" />
              <span>Vista Previa en Vivo del Recibo</span>
            </div>
            <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border-emerald-500/25">
              Live Preview
            </span>
          </div>

          <div className="rounded-[2.25rem] liquid-glass-elevated border border-white/80 dark:border-white/10 p-6 shadow-xl space-y-5 bg-white/95 dark:bg-slate-900/90 backdrop-blur-2xl text-slate-900 dark:text-slate-100">
            {/* Header del recibo maqueta */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200/70 dark:border-white/10 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <QoreLogo variant="dark" layout="horizontal" className="h-7 w-auto dark:hidden" />
                  <QoreLogo variant="light" layout="horizontal" className="h-7 w-auto hidden dark:block" />
                </div>
                <p className="text-xs font-black text-slate-900 dark:text-white pt-1 leading-tight">
                  {issuerName || `Administración ${clusterName}`}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                  {address || `${developmentName}, Estado de México`}
                </p>
                <p className="text-[10px] text-slate-400 font-mono">
                  {contactPhone} {contactEmail ? `· ${contactEmail}` : ''}
                </p>
              </div>

              <div className="text-right shrink-0">
                <span className="liquid-pill inline-block border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[9px] font-black uppercase text-emerald-800 dark:text-emerald-300">
                  ✓ Validado
                </span>
                <p className="mt-2 text-[10px] font-mono font-black text-blue-700 dark:text-blue-400">
                  {previewFolio}
                </p>
                <p className="text-[9px] text-slate-400">
                  Día de corte: {dueDay} de cada mes
                </p>
              </div>
            </div>

            {/* Vivienda muestra */}
            <div className="rounded-xl bg-slate-50 dark:bg-white/5 p-3.5 border border-slate-100 dark:border-white/5 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-slate-800 dark:text-slate-200">Casa 01 · Propietario</span>
                <span className="text-[10px] text-slate-400">{clusterName}</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Concepto: Cuota Ordinaria de Mantenimiento
              </p>
            </div>

            {/* Desglose muestra */}
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-dashed border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 text-[11px]">
                <span>Monto base mensual:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">${formattedFee} MXN</span>
              </div>
              <div className="flex justify-between py-1 border-b border-dashed border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 text-[11px]">
                <span>Días de gracia autorizados:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{graceDays} días</span>
              </div>
              <div className="flex justify-between pt-1 font-black text-sm text-slate-900 dark:text-white">
                <span>Total a liquidar:</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-mono">${formattedFee} MXN</span>
              </div>
            </div>

            {/* Pie institucional */}
            <div className="pt-2 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between text-[10px] text-slate-400">
              <span className="truncate">Emite: {managerName || 'Administración'}</span>
              <span className="font-mono">Hash SHA-256 ✓</span>
            </div>
          </div>
        </aside>
      </div>
    </form>
  );
}
