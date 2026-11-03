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
      {/* PESTAÑAS PRINCIPALES */}
      <div className="flex border-b border-slate-200">
        <button
          type="button"
          onClick={() => {
            setActiveTab('create');
            setSuccessInfo(null);
            setErrorMessage(null);
          }}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-bold transition-colors ${
            activeTab === 'create'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Send size={16} />
          <span>Nuevo Comunicado</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('history');
            setSuccessInfo(null);
            setErrorMessage(null);
          }}
          className={`flex items-center gap-2 border-b-2 px-5 py-3 text-sm font-bold transition-colors ${
            activeTab === 'history'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Clock size={16} />
          <span>Historial de Emisiones ({historyList.length})</span>
        </button>
      </div>

      {activeTab === 'create' ? (
        <div className="space-y-6">
          {/* PLANTILLAS RÁPIDAS (1-CLICK) */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Sparkles size={15} className="text-amber-500" />
              <span>Plantillas Rápidas (1-Click)</span>
            </div>
            <p className="text-xs text-slate-500">
              Carga textos predefinidos con formato institucional para acelerar avisos comunes.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => applyTemplate('adeudo')}
                className="flex items-start gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/50 p-3 text-left hover:bg-amber-100/60 transition active:scale-[0.98]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 font-bold">
                  <DollarSign size={16} />
                </span>
                <div>
                  <p className="text-xs font-bold text-amber-900">Aviso de Adeudo</p>
                  <p className="text-[11px] text-amber-700/80 mt-0.5">
                    Cobranza con enlace directo a Finanzas
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyTemplate('agua')}
                className="flex items-start gap-2.5 rounded-2xl border border-sky-200/80 bg-sky-50/50 p-3 text-left hover:bg-sky-100/60 transition active:scale-[0.98]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 font-bold">
                  <Wrench size={16} />
                </span>
                <div>
                  <p className="text-xs font-bold text-sky-900">Corte de Agua</p>
                  <p className="text-[11px] text-sky-700/80 mt-0.5">
                    Suspensión por lavado de cisterna
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => applyTemplate('porton')}
                className="flex items-start gap-2.5 rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-3 text-left hover:bg-indigo-100/60 transition active:scale-[0.98]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 font-bold">
                  <Megaphone size={16} />
                </span>
                <div>
                  <p className="text-xs font-bold text-indigo-900">Mant. de Portón</p>
                  <p className="text-[11px] text-indigo-700/80 mt-0.5">
                    Ajuste de brazos y motores
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* FORMULARIO DE EMISIÓN */}
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-xs space-y-5"
          >
            {/* ALERTAS DE ÉXITO O ERROR */}
            {successInfo && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 flex items-start gap-3">
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-sm">¡Comunicado despachado con éxito!</p>
                  <p className="mt-0.5">
                    Se registraron <strong>{successInfo.recipientsCount}</strong> notificaciones en el buzón interno y se enviaron <strong>{successInfo.pushSentCount}</strong> alertas Web Push en tiempo real.
                  </p>
                </div>
              </div>
            )}

            {errorMessage && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900 flex items-start gap-3">
                <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
                <p className="font-semibold">{errorMessage}</p>
              </div>
            )}

            {/* SELECTOR DE ALCANCE */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                Alcance del Comunicado *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  onClick={() => setScopeLevel('CLUSTER_BROADCAST')}
                  className={`flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition-all ${
                    scopeLevel === 'CLUSTER_BROADCAST'
                      ? 'border-blue-500 bg-blue-50/40 ring-2 ring-blue-100'
                      : 'border-slate-200 bg-white hover:border-slate-300'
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
                    <div className="flex items-center gap-1.5 font-bold text-sm text-slate-900">
                      <Radio size={16} className="text-blue-600" />
                      <span>Toda la privada</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Broadcast general a todos los residentes de {clusterName}.
                    </p>
                  </div>
                </label>

                <label
                  onClick={() => setScopeLevel('CLUSTER_DIRECT_UNIT')}
                  className={`flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition-all ${
                    scopeLevel === 'CLUSTER_DIRECT_UNIT'
                      ? 'border-blue-500 bg-blue-50/40 ring-2 ring-blue-100'
                      : 'border-slate-200 bg-white hover:border-slate-300'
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
                    <div className="flex items-center gap-1.5 font-bold text-sm text-slate-900">
                      <Home size={16} className="text-emerald-600" />
                      <span>Mensaje Directo por Casa</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Notificación privada dirigida a los residentes de una vivienda en particular.
                    </p>
                  </div>
                </label>
              </div>
            </div>

            {/* SELECTOR DE UNIDAD (SI ES MENSAJE DIRECTO) */}
            {scopeLevel === 'CLUSTER_DIRECT_UNIT' && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <label className="block text-xs font-bold text-slate-800">
                  Selecciona la Casa / Unidad Destinataria *
                </label>
                <select
                  required
                  value={targetUnitId}
                  onChange={(e) => setTargetUnitId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Categoría *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prioridad del Despacho *
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
                >
                  <option value="NORMAL">Normal (In-App y Push estándar)</option>
                  <option value="HIGH">Alta (Alerta prioritaria)</option>
                  <option value="URGENT">Urgente (Notificación inmediata)</option>
                </select>
              </div>
            </div>

            {/* TÍTULO */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Título del Comunicado *
                </label>
                <span className="text-[11px] text-slate-400">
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
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 text-base md:text-sm font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {/* MENSAJE */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Cuerpo del Mensaje *
                </label>
                <span className="text-[11px] text-slate-400">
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
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 text-base md:text-sm font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 leading-relaxed"
              />
            </div>

            {/* URL DE ACCIÓN */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Enlace / Acción Opcional
              </label>
              <select
                value={actionUrl}
                onChange={(e) => setActionUrl(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 text-base md:text-sm font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="">Solo lectura del comunicado (sin redirección)</option>
                <option value="/residente/comunicados">Tablero de Comunicados (/residente/comunicados)</option>
                <option value="/residente/finanzas">Estado de Cuenta y Finanzas (/residente/finanzas)</option>
                <option value="/residente/amenidades">Amenidades y Reservaciones (/residente/amenidades)</option>
                <option value="/residente/qr">Accesos y Pases QR (/residente/qr)</option>
                <option value="/residente/paquetes">Paquetería en Caseta (/residente/paquetes)</option>
                <option value="/residente/incidencias">Atención y Reportes (/residente/incidencias)</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-400">
                Si se selecciona una sección, el comunicado mostrará un botón directo hacia esa vista.
              </p>
            </div>

            {/* BOTÓN DE ENVÍO */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-end">
              <button
                type="submit"
                disabled={isPending || !title.trim() || !message.trim()}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-2.5 font-bold text-white shadow-sm hover:bg-blue-700 transition active:scale-[0.99] disabled:opacity-50"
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
        /* HISTORIAL DE EMISIONES */
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Bitácora de Comunicados Emitidos
              </h2>
              <p className="text-xs text-slate-500">
                Historial de avisos y notificaciones en cascada emitidos para {clusterName}.
              </p>
            </div>
          </div>

          {historyList.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <FileText size={36} className="mx-auto mb-2 text-slate-300" />
              <p className="text-sm font-semibold text-slate-600">
                Aún no has emitido comunicados
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Utiliza la pestaña "Nuevo Comunicado" para enviar tu primer aviso.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {historyList.map((item) => (
                <div key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 uppercase tracking-wider">
                        {item.category}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {item.scopeLevel === 'CLUSTER_BROADCAST' ? 'Toda la privada' : 'Mensaje Directo'}
                      </span>
                      {item.priority === 'HIGH' && (
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                          Alta
                        </span>
                      )}
                      {item.priority === 'URGENT' && (
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          Urgente
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400">
                      {new Date(item.createdAt).toLocaleString('es-MX', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">
                    {item.message}
                  </p>

                  <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
                    <span>Emitido por: {item.senderName}</span>
                    {item.actionUrl && (
                      <span className="text-blue-600 font-medium">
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
