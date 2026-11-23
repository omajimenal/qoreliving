'use client';

import { useState, useTransition } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  DollarSign,
  FileText,
  Home,
  Loader2,
  Megaphone,
  Radio,
  Send,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';
import { sendAnnouncementAction } from '@/modules/notifications/actions';
import type { ScopeLevel } from '@/shared/db/schema';

interface UnitOption {
  id: string;
  unitNumber: string;
  currentBalance: string;
}

interface AnnouncementHistoryItem {
  id: string;
  title: string;
  message: string;
  scopeLevel: ScopeLevel;
  category: string;
  priority: string;
  actionUrl: string | null;
  createdAt: Date | string;
  senderName: string;
}

interface ComunicadosClientProps {
  clusterId: string;
  clusterName: string;
  units: UnitOption[];
  initialHistory: AnnouncementHistoryItem[];
}

export function ComunicadosClient({
  clusterId,
  clusterName,
  units,
  initialHistory,
}: ComunicadosClientProps) {
  const [activeTab, setActiveTab] = useState<'create' | 'history'>('create');
  const [isPending, startTransition] = useTransition();

  // Form State
  const [scopeLevel, setScopeLevel] = useState<ScopeLevel>('CLUSTER_BROADCAST');
  const [targetUnitId, setTargetUnitId] = useState<string>('');
  const [category, setCategory] = useState<string>('General');
  const [priority, setPriority] = useState<'NORMAL' | 'HIGH' | 'URGENT'>('NORMAL');
  const [title, setTitle] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [actionUrl, setActionUrl] = useState<string>('');

  // Feedback State
  const [successInfo, setSuccessInfo] = useState<{
    recipientsCount: number;
    pushSentCount: number;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // History list state
  const [historyList, setHistoryList] = useState<AnnouncementHistoryItem[]>(initialHistory);

  // Quick Templates
  function applyTemplate(type: 'adeudo' | 'agua' | 'porton') {
    setSuccessInfo(null);
    setErrorMessage(null);

    if (type === 'adeudo') {
      setTitle('Aviso de Cuota de Mantenimiento Pendiente');
      setCategory('Cobranza');
      setPriority('HIGH');
      setMessage(
        'Estimado residente, le recordamos que presenta un saldo pendiente en sus cuotas de mantenimiento. Le invitamos cordialmente a regularizar su cuenta para mantener la operación continua de servicios y amenidades activas en nuestra privada.'
      );
      setActionUrl('/residente/finanzas');
    } else if (type === 'agua') {
      setTitle('Suspensión Temporal de Suministro de Agua');
      setCategory('Mantenimiento');
      setPriority('HIGH');
      setMessage(
        'Se realizará una suspensión programada del suministro de agua potable el día de mañana de 09:00 a 14:00 hrs por trabajos de mantenimiento y lavado en la cisterna general. Recomendamos almacenar agua con anticipación.'
      );
      setActionUrl('');
    } else if (type === 'porton') {
      setTitle('Mantenimiento Preventivo de Portón y Motores');
      setCategory('Mantenimiento');
      setPriority('NORMAL');
      setMessage(
        'Se estarán realizando trabajos de lubricación, ajuste y balanceo en los brazos mecánicos del portón vehicular principal. El acceso se operará de manera asistida y manual por el personal de vigilancia en turno.'
      );
      setActionUrl('');
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSuccessInfo(null);
    setErrorMessage(null);

    if (scopeLevel === 'CLUSTER_DIRECT_UNIT' && !targetUnitId) {
      setErrorMessage('Por favor selecciona la casa o unidad destinataria.');
      return;
    }

    startTransition(async () => {
      const res = await sendAnnouncementAction({
        scopeLevel,
        targetClusterId: clusterId,
        targetUnitId: scopeLevel === 'CLUSTER_DIRECT_UNIT' ? targetUnitId : undefined,
        category,
        priority,
        title,
        message,
        actionUrl: actionUrl.trim() || undefined,
      });

      if (!res.success) {
        setErrorMessage(res.error || 'Ocurrió un error al enviar el comunicado.');
      } else {
        setSuccessInfo({
          recipientsCount: res.recipientsCount ?? 0,
          pushSentCount: res.pushSentCount ?? 0,
        });

        // Add to history locally
        setHistoryList((prev) => [
          {
            id: res.announcementId || String(Date.now()),
            title,
            message,
            scopeLevel,
            category,
            priority,
            actionUrl: actionUrl.trim() || null,
            createdAt: new Date(),
            senderName: 'Tú (Administrador)',
          },
          ...prev,
        ]);

        // Clear form
        setTitle('');
        setMessage('');
        setActionUrl('');
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* =========================================================================
          PESTAÑAS PRINCIPALES (Liquid Glass Segmented)
         ========================================================================= */}
      <div className="liquid-glass-subtle p-1.5 rounded-2xl border border-white/60 dark:border-white/10 inline-flex w-full sm:w-auto">
        <button
          type="button"
          onClick={() => {
            setActiveTab('create');
            setSuccessInfo(null);
            setErrorMessage(null);
          }}
          className={`liquid-pill flex-1 sm:flex-initial flex items-center justify-center gap-2 min-h-[42px] px-5 text-xs font-extrabold transition-all ${
            activeTab === 'create'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60'
          }`}
        >
          <Send size={15} />
          <span>Nuevo Comunicado</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('history');
            setSuccessInfo(null);
            setErrorMessage(null);
          }}
          className={`liquid-pill flex-1 sm:flex-initial flex items-center justify-center gap-2 min-h-[42px] px-5 text-xs font-extrabold transition-all ${
            activeTab === 'history'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60'
          }`}
        >
          <Clock size={15} />
          <span>Historial de Emisiones ({historyList.length})</span>
        </button>
      </div>

      {activeTab === 'create' ? (
        <div className="space-y-6">
          {/* PLANTILLAS RÁPIDAS (1-CLICK) */}
          <div className="liquid-glass rounded-[2.25rem] p-5 sm:p-6 shadow-xs space-y-3.5 border border-white/70 dark:border-white/10">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Sparkles size={16} className="text-amber-500" />
              <span>Plantillas Rápidas (1-Click)</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Carga textos predefinidos con formato institucional para acelerar avisos comunes.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <button
                type="button"
                onClick={() => applyTemplate('adeudo')}
                className="liquid-glass-subtle flex items-start gap-3 rounded-2xl p-3.5 text-left border border-amber-300/60 dark:border-amber-500/30 bg-amber-50/40 dark:bg-amber-500/10 hover:bg-amber-100/60 dark:hover:bg-amber-500/20 transition-all active:scale-[0.98]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-800 dark:text-amber-300 font-black">
                  <DollarSign size={17} />
                </span>
                <div>
                  <p className="text-xs font-black text-amber-950 dark:text-amber-200">Aviso de Adeudo</p>
                  <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5 font-medium">
                    Cobranza con enlace directo a Finanzas
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyTemplate('agua')}
                className="liquid-glass-subtle flex items-start gap-3 rounded-2xl p-3.5 text-left border border-sky-300/60 dark:border-sky-500/30 bg-sky-50/40 dark:bg-sky-500/10 hover:bg-sky-100/60 dark:hover:bg-sky-500/20 transition-all active:scale-[0.98]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 text-sky-800 dark:text-sky-300 font-black">
                  <Wrench size={17} />
                </span>
                <div>
                  <p className="text-xs font-black text-sky-950 dark:text-sky-200">Corte de Agua</p>
                  <p className="text-[11px] text-sky-800/80 dark:text-sky-300/80 mt-0.5 font-medium">
                    Suspensión por lavado de cisterna
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyTemplate('porton')}
                className="liquid-glass-subtle flex items-start gap-3 rounded-2xl p-3.5 text-left border border-indigo-300/60 dark:border-indigo-500/30 bg-indigo-50/40 dark:bg-indigo-500/10 hover:bg-indigo-100/60 dark:hover:bg-indigo-500/20 transition-all active:scale-[0.98]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 font-black">
                  <Megaphone size={17} />
                </span>
                <div>
                  <p className="text-xs font-black text-indigo-950 dark:text-indigo-200">Mant. de Portón</p>
                  <p className="text-[11px] text-indigo-800/80 dark:text-indigo-300/80 mt-0.5 font-medium">
                    Ajuste de brazos y motores
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* FORMULARIO DE EMISIÓN */}
          <form
            onSubmit={handleSubmit}
            className="liquid-glass-elevated rounded-[2.25rem] p-6 sm:p-8 shadow-sm space-y-5 border border-white/80 dark:border-white/10"
          >
            {/* ALERTAS DE ÉXITO O ERROR */}
            {successInfo && (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/15 dark:bg-emerald-500/20 p-4 text-xs text-emerald-950 dark:text-emerald-200 flex items-start gap-3">
                <CheckCircle2 size={19} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-black text-sm">¡Comunicado despachado con éxito!</p>
                  <p className="mt-0.5 font-medium">
                    Se registraron <strong>{successInfo.recipientsCount}</strong> notificaciones en el buzón interno y se enviaron <strong>{successInfo.pushSentCount}</strong> alertas Web Push en tiempo real.
                  </p>
                </div>
              </div>
            )}

            {errorMessage && (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/15 dark:bg-rose-500/20 p-4 text-xs text-rose-950 dark:text-rose-200 flex items-start gap-3">
                <AlertTriangle size={19} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <p className="font-extrabold">{errorMessage}</p>
              </div>
            )}

            {/* SELECTOR DE ALCANCE */}
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
                Alcance del Comunicado *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  onClick={() => setScopeLevel('CLUSTER_BROADCAST')}
                  className={`flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition-all ${
                    scopeLevel === 'CLUSTER_BROADCAST'
                      ? 'liquid-glass-elevated border-2 border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-500/15 shadow-sm ring-2 ring-blue-500/20'
                      : 'liquid-glass border border-white/60 dark:border-white/10 hover:bg-white/70 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="scopeLevel"
                    value="CLUSTER_BROADCAST"
                    checked={scopeLevel === 'CLUSTER_BROADCAST'}
                    onChange={() => setScopeLevel('CLUSTER_BROADCAST')}
                    className="mt-1 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <div className="flex items-center gap-1.5 font-black text-sm text-slate-900 dark:text-white">
                      <Radio size={16} className="text-blue-600 dark:text-blue-400" />
                      <span>Toda la privada</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                      Broadcast general a todos los residentes de {clusterName}.
                    </p>
                  </div>
                </label>

                <label
                  onClick={() => setScopeLevel('CLUSTER_DIRECT_UNIT')}
                  className={`flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition-all ${
                    scopeLevel === 'CLUSTER_DIRECT_UNIT'
                      ? 'liquid-glass-elevated border-2 border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-500/15 shadow-sm ring-2 ring-blue-500/20'
                      : 'liquid-glass border border-white/60 dark:border-white/10 hover:bg-white/70 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="scopeLevel"
                    value="CLUSTER_DIRECT_UNIT"
                    checked={scopeLevel === 'CLUSTER_DIRECT_UNIT'}
                    onChange={() => setScopeLevel('CLUSTER_DIRECT_UNIT')}
                    className="mt-1 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <div className="flex items-center gap-1.5 font-black text-sm text-slate-900 dark:text-white">
                      <Home size={16} className="text-emerald-600 dark:text-emerald-400" />
                      <span>Mensaje Directo por Casa</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                      Notificación privada dirigida a los residentes de una vivienda en particular.
                    </p>
                  </div>
                </label>
              </div>
            </div>

            {/* SELECTOR DE UNIDAD (SI ES MENSAJE DIRECTO) */}
            {scopeLevel === 'CLUSTER_DIRECT_UNIT' && (
              <div className="liquid-glass-subtle rounded-2xl border border-white/60 dark:border-white/10 p-4 space-y-2">
                <label className="block text-xs font-black text-slate-800 dark:text-slate-200">
                  Selecciona la Casa / Unidad Destinataria *
                </label>
                <select
                  required
                  value={targetUnitId}
                  onChange={(e) => setTargetUnitId(e.target.value)}
                  className="liquid-input w-full min-h-[46px] rounded-2xl px-3.5 text-sm font-semibold text-slate-900 dark:text-white shadow-2xs"
                >
                  <option value="" disabled>
                    -- Selecciona una casa ({units.length} disponibles) --
                  </option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.unitNumber} {Number(u.currentBalance) > 0 ? `· Adeudo: $${Number(u.currentBalance).toLocaleString('es-MX')} MXN` : '· Al corriente'}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* CATEGORÍA Y PRIORIDAD */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5">
                  Categoría *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="liquid-input w-full min-h-[46px] rounded-2xl px-3.5 text-sm font-semibold text-slate-900 dark:text-white shadow-2xs"
                >
                  <option value="General">General / Comunidad</option>
                  <option value="Urgente">Urgente / Importante</option>
                  <option value="Mantenimiento">Mantenimiento y Obras</option>
                  <option value="Cobranza">Cobranza / Finanzas</option>
                  <option value="Paquetería">Paquetería</option>
                  <option value="Seguridad">Seguridad y Vigilancia</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5">
                  Prioridad del Despacho *
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="liquid-input w-full min-h-[46px] rounded-2xl px-3.5 text-sm font-semibold text-slate-900 dark:text-white shadow-2xs"
                >
                  <option value="NORMAL">Normal (In-App y Push estándar)</option>
                  <option value="HIGH">Alta (Alerta prioritaria)</option>
                  <option value="URGENT">Urgente (Notificación inmediata)</option>
                </select>
              </div>
            </div>

            {/* TÍTULO */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                  Título del Comunicado *
                </label>
                <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                  {title.length}/100
                </span>
              </div>
              <input
                required
                type="text"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Trabajos de jardinería en áreas comunes"
                className="liquid-input w-full min-h-[46px] rounded-2xl px-4 text-base md:text-sm font-semibold text-slate-900 dark:text-white shadow-2xs"
              />
            </div>

            {/* MENSAJE */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                  Cuerpo del Mensaje *
                </label>
                <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                  {message.length}/1000
                </span>
              </div>
              <textarea
                required
                rows={5}
                maxLength={1000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Escribe el contenido detallado del aviso para los vecinos..."
                className="liquid-input w-full rounded-2xl p-4 text-base md:text-sm font-medium text-slate-900 dark:text-white shadow-2xs leading-relaxed"
              />
            </div>

            {/* URL DE ACCIÓN */}
            <div>
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5">
                Enlace / Acción Opcional
              </label>
              <select
                value={actionUrl}
                onChange={(e) => setActionUrl(e.target.value)}
                className="liquid-input w-full min-h-[46px] rounded-2xl px-3.5 text-base md:text-sm font-semibold text-slate-900 dark:text-white shadow-2xs"
              >
                <option value="">Solo lectura del comunicado (sin redirección)</option>
                <option value="/residente/comunicados">Tablero de Comunicados (/residente/comunicados)</option>
                <option value="/residente/finanzas">Estado de Cuenta y Finanzas (/residente/finanzas)</option>
                <option value="/residente/amenidades">Amenidades y Reservaciones (/residente/amenidades)</option>
                <option value="/residente/qr">Accesos y Pases QR (/residente/qr)</option>
                <option value="/residente/paquetes">Paquetería en Caseta (/residente/paquetes)</option>
                <option value="/residente/incidencias">Atención y Reportes (/residente/incidencias)</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                Si se selecciona una sección, el comunicado mostrará un botón directo hacia esa vista.
              </p>
            </div>

            {/* BOTÓN DE ENVÍO */}
            <div className="pt-3 border-t border-slate-200/50 dark:border-white/10 flex items-center justify-end">
              <button
                type="submit"
                disabled={isPending || !title.trim() || !message.trim()}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-7 py-2.5 font-black text-sm text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 transition-all active:scale-[0.98] disabled:opacity-50"
              >
                {isPending ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Despachando notificaciones...</span>
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    <span>Emitir Comunicado y Notificar</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* =========================================================================
            HISTORIAL DE EMISIONES (Liquid Glass)
           ========================================================================= */
        <div className="liquid-glass rounded-[2.25rem] p-6 sm:p-7 shadow-sm space-y-4 border border-white/70 dark:border-white/10">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200/50 dark:border-white/10">
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                Bitácora de Comunicados Emitidos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                Historial de avisos y notificaciones en cascada emitidos para {clusterName}.
              </p>
            </div>
          </div>

          {historyList.length === 0 ? (
            <div className="py-12 text-center text-slate-400 dark:text-slate-500">
              <FileText size={38} className="mx-auto mb-2 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-bold text-slate-600 dark:text-slate-400">
                Aún no has emitido comunicados
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 font-medium">
                Utiliza la pestaña &quot;Nuevo Comunicado&quot; para enviar tu primer aviso.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {historyList.map((item) => (
                <div key={item.id} className="liquid-glass-subtle rounded-2xl p-4.5 border border-white/60 dark:border-white/10 space-y-2.5 shadow-2xs">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-black text-blue-800 dark:text-blue-300 bg-blue-500/15 dark:bg-blue-500/20 border-blue-500/25 dark:border-blue-500/30 uppercase tracking-wider">
                        {item.category}
                      </span>
                      <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-300 bg-white/70 dark:bg-slate-800/70 border-slate-200 dark:border-white/10">
                        {item.scopeLevel === 'CLUSTER_BROADCAST' ? 'Toda la privada' : 'Mensaje Directo'}
                      </span>
                      {item.priority === 'HIGH' && (
                        <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-black text-amber-800 dark:text-amber-300 bg-amber-500/15 dark:bg-amber-500/20 border-amber-500/25 dark:border-amber-500/30">
                          Alta
                        </span>
                      )}
                      {item.priority === 'URGENT' && (
                        <span className="liquid-pill px-2.5 py-0.5 text-[10px] font-black text-rose-800 dark:text-rose-300 bg-rose-500/15 dark:bg-rose-500/20 border-rose-500/25 dark:border-rose-500/30">
                          Urgente
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                      {new Date(item.createdAt).toLocaleString('es-MX', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>

                  <h3 className="text-sm font-black text-slate-900 dark:text-white">{item.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap font-medium">
                    {item.message}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/50 dark:border-white/10 text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                    <span>Emitido por: <strong className="text-slate-700 dark:text-slate-200">{item.senderName}</strong></span>
                    {item.actionUrl && (
                      <span className="text-blue-600 dark:text-blue-400 font-bold">
                        Acción: {item.actionUrl}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
