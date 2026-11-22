'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Check,
  CheckCheck,
  DollarSign,
  Info,
  Loader2,
  Megaphone,
  Package,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  getMyNotificationsAction,
  markAllAsReadAction,
  markAsReadAction,
} from '@/modules/notifications/actions';
import { usePushNotifications } from '@/shared/hooks/use-push-notifications';
import type { Notification } from '@/shared/db/schema';

function formatRelativeTime(dateInput: Date | string | null): string {
  if (!dateInput) return '';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffSec < 60) return 'Hace un momento';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 7) return `Hace ${diffDays} d`;
  return date.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
}

function getCategoryIcon(category: string) {
  const cat = category.toUpperCase();
  if (cat.includes('COBRANZA') || cat.includes('FINANZA') || cat.includes('ADEUDO')) {
    return {
      icon: DollarSign,
      bg: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
    };
  }
  if (cat.includes('URGENTE') || cat.includes('CRITIC')) {
    return {
      icon: AlertTriangle,
      bg: 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300',
    };
  }
  if (cat.includes('MANTENIMIENTO') || cat.includes('OBRA') || cat.includes('AGUA')) {
    return {
      icon: Wrench,
      bg: 'bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-300',
    };
  }
  if (cat.includes('PAQUET') || cat.includes('ENTREGA')) {
    return {
      icon: Package,
      bg: 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300',
    };
  }
  if (cat.includes('SEGURIDAD') || cat.includes('ACCESO')) {
    return {
      icon: ShieldCheck,
      bg: 'bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-300',
    };
  }
  return {
    icon: Megaphone,
    bg: 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
  };
}

function playNotificationChime() {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    // Nota 1: E5 (659.25 Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(659.25, now);
    gain1.gain.setValueAtTime(0, now);
    gain1.gain.linearRampToValueAtTime(0.12, now + 0.02);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.22);

    // Nota 2: A5 (880 Hz) - acorde mayor limpio
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.1);
    gain2.gain.setValueAtTime(0, now + 0.1);
    gain2.gain.linearRampToValueAtTime(0.16, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.42);

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch (_err) {
    // Silencioso ante restricciones de interacción de navegadores
  }
}

export function NotificationsPopover() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [liveToast, setLiveToast] = useState<Notification | null>(null);
  const [isPending, startTransition] = useTransition();

  const previousUnreadCountRef = useRef<number | null>(null);
  const isInitialLoadRef = useRef<boolean>(true);

  const { isSupported, isSubscribed, subscribe, isLoading: pushLoading } =
    usePushNotifications();

  // Auto-dismiss del live toast a los 7 segundos
  useEffect(() => {
    if (!liveToast) return;
    const timer = setTimeout(() => {
      setLiveToast(null);
    }, 7000);
    return () => clearTimeout(timer);
  }, [liveToast]);

  async function loadNotifications() {
    try {
      const res = await getMyNotificationsAction({ limit: 20 });
      if (res.success && res.notifications) {
        setNotifications(res.notifications);
        const newUnread = res.unreadCount;
        setUnreadCount(newUnread);

        // Detectar si el número de notificaciones no leídas aumentó respecto al estado previo
        if (
          !isInitialLoadRef.current &&
          previousUnreadCountRef.current !== null &&
          newUnread > previousUnreadCountRef.current
        ) {
          const latest = res.notifications[0];
          if (latest) {
            setLiveToast(latest);
          }
          playNotificationChime();
        }

        isInitialLoadRef.current = false;
        previousUnreadCountRef.current = newUnread;
      }
    } catch (err) {
      console.warn('Error cargando notificaciones:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // 1. Carga inicial
    loadNotifications();

    // 2. Polling inteligente cada 12 segundos SOLO si la pestaña está activa
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        loadNotifications();
      }
    }, 12000);

    // 3. Consulta inmediata al recuperar el foco o visibilidad
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadNotifications();
      }
    };
    const handleFocus = () => {
      loadNotifications();
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    // 4. Sincronización instantánea con el Service Worker (0 segundos)
    const handleServiceWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type === 'PUSH_RECEIVED') {
        loadNotifications();
      }
    };

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);
    }

    return () => {
      clearInterval(interval);
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleServiceWorkerMessage);
      }
    };
  }, []);

  useEffect(() => {
    if (open) {
      loadNotifications();
    }
  }, [open]);

  function handleMarkAsRead(id: string, e?: React.MouseEvent) {
    if (e) e.stopPropagation();
    startTransition(async () => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      await markAsReadAction(id);
    });
  }

  function handleMarkAllAsRead() {
    startTransition(async () => {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      await markAllAsReadAction();
    });
  }

  function handleNotificationClick(item: Notification) {
    if (!item.isRead) {
      handleMarkAsRead(item.id);
    }
    setOpen(false);
    const raw = item.actionUrl?.trim() || '';
    const isValidRoute =
      raw.startsWith('/residente') ||
      raw.startsWith('/admin') ||
      raw.startsWith('/tenant') ||
      raw.startsWith('/superuser') ||
      raw.startsWith('/seguridad') ||
      raw.startsWith('/clubhouse') ||
      raw.startsWith('/cuenta') ||
      raw.startsWith('/pases/') ||
      raw.startsWith('/recibos/') ||
      raw.startsWith('https://') ||
      raw.startsWith('http://');
    if (isValidRoute) {
      router.push(raw as any);
    }
  }

  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Notificaciones ${
            unreadCount > 0 ? `(${unreadCount} no leídas)` : ''
          }`}
          className="relative flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900/75 text-slate-600 dark:text-slate-200 shadow-[0_4px_16px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] backdrop-blur-xl transition hover:border-blue-300 dark:hover:border-white/20 hover:text-blue-600 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800/80 active:scale-95 cursor-pointer"
        >
          <Bell size={18} />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white shadow-sm ring-2 ring-white dark:ring-slate-900">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-[calc(100vw-1.5rem)] max-w-sm sm:w-[400px] max-h-[82vh] mx-3 sm:mx-0 p-0 flex flex-col rounded-3xl bg-white dark:bg-slate-900/95 border border-slate-200/90 dark:border-white/15 shadow-2xl overflow-hidden backdrop-blur-2xl text-slate-900 dark:text-slate-100"
      >
        {/* ENCABEZADO */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 p-4 bg-slate-50/50 dark:bg-white/[0.04]">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              Notificaciones
            </span>
            {unreadCount > 0 && (
              <span className="rounded-full bg-blue-50 dark:bg-blue-500/20 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                {unreadCount} nuevas
              </span>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllAsRead}
              disabled={isPending}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-white transition"
            >
              <CheckCheck size={14} />
              <span>Marcar todas</span>
            </button>
          )}
        </div>

        {/* MINI BANNER: ACTIVAR NOTIFICACIONES PUSH NATIVAS */}
        {isSupported && !isSubscribed && (
          <div className="border-b border-blue-100 dark:border-blue-500/20 bg-blue-50/70 dark:bg-blue-500/10 p-3 sm:p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                <BellRing size={15} />
              </span>
              <p className="text-[11px] font-medium text-slate-700 dark:text-slate-300 leading-tight">
                Activa las alertas en tu celular para no perderte avisos importantes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => subscribe()}
              disabled={pushLoading}
              className="shrink-0 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition active:scale-95 disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
            >
              {pushLoading && <Loader2 size={12} className="animate-spin" />}
              <span>Activar</span>
            </button>
          </div>
        )}

        {/* LISTADO DE NOTIFICACIONES */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-white/10 overscroll-contain max-h-[50vh]">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 text-slate-400 dark:text-slate-500 gap-2">
              <Loader2 size={24} className="animate-spin text-blue-600 dark:text-blue-400" />
              <p className="text-xs">Cargando avisos...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-white/10 text-slate-400 dark:text-slate-500 mb-2">
                <Bell size={20} />
              </div>
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Estás al día
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                No tienes notificaciones pendientes en este momento.
              </p>
            </div>
          ) : (
            notifications.map((item) => {
              const { icon: CatIcon, bg: catBg } = getCategoryIcon(item.category);
              return (
                <div
                  key={item.id}
                  onClick={() => handleNotificationClick(item)}
                  className={`group relative flex items-start gap-3 p-3.5 transition-colors cursor-pointer hover:bg-slate-50/80 dark:hover:bg-white/5 ${
                    !item.isRead ? 'bg-blue-50/30 dark:bg-blue-500/[0.08] font-medium' : 'bg-transparent'
                  }`}
                >
                  {/* ÍCONO CATEGORÍA */}
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold shadow-xs ${catBg}`}
                  >
                    <CatIcon size={16} />
                  </span>

                  {/* CONTENIDO */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {item.title}
                      </p>
                      <span className="shrink-0 text-[10px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>

                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {item.message}
                    </p>

                    <div className="mt-1.5 flex items-center justify-between">
                      <span className="inline-block rounded-md bg-slate-100 dark:bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                        {item.category}
                      </span>

                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={(e) => handleMarkAsRead(item.id, e)}
                          title="Marcar como leída"
                          className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:bg-slate-200 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-slate-200 transition"
                        >
                          <Check size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* INDICADOR NO LEÍDO */}
                  {!item.isRead && (
                    <span className="absolute left-1.5 top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
                  )}
                </div>
              );
            })
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>

    {/* TOAST DISCRETO EN TIEMPO REAL AL RECIBIR NOTIFICACIONES NUEVAS */}
    {liveToast && (
      <div
        role="status"
        aria-live="polite"
        className="fixed top-4 right-4 sm:top-5 sm:right-5 z-[9999] max-w-sm sm:max-w-md w-[calc(100vw-2rem)] rounded-2xl liquid-glass-elevated border border-white/90 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 p-4 shadow-2xl backdrop-blur-2xl flex items-start gap-3.5 animate-in fade-in slide-in-from-top-4 duration-300"
      >
        {(() => {
          const { icon: CatIcon, bg: catBg } = getCategoryIcon(liveToast.category);
          return (
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${catBg}`}>
              <CatIcon size={20} />
            </span>
          );
        })()}
        <div
          className="flex-1 min-w-0 cursor-pointer"
          onClick={() => {
            handleNotificationClick(liveToast);
            setLiveToast(null);
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Nueva Notificación
            </span>
            <span className="text-[10px] font-medium text-slate-400">
              Ahora
            </span>
          </div>
          <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5">
            {liveToast.title}
          </h4>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 mt-0.5 leading-snug">
            {liveToast.message}
          </p>
        </div>
        <div className="flex flex-col items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 transition cursor-pointer"
            aria-label="Cerrar notificación"
          >
            <X size={15} />
          </button>
          {liveToast.actionUrl && (
            <button
              type="button"
              onClick={() => {
                handleNotificationClick(liveToast);
                setLiveToast(null);
              }}
              className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline px-1 py-0.5 cursor-pointer"
            >
              Ver
            </button>
          )}
        </div>
      </div>
    )}
  </>
  );
}
