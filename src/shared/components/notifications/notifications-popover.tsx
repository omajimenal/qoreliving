'use client';

import { useEffect, useState, useTransition } from 'react';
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
      bg: 'bg-emerald-50 text-emerald-600',
    };
  }
  if (cat.includes('URGENTE') || cat.includes('CRITIC')) {
    return {
      icon: AlertTriangle,
      bg: 'bg-rose-50 text-rose-600',
    };
  }
  if (cat.includes('MANTENIMIENTO') || cat.includes('OBRA') || cat.includes('AGUA')) {
    return {
      icon: Wrench,
      bg: 'bg-sky-50 text-sky-600',
    };
  }
  if (cat.includes('PAQUET') || cat.includes('ENTREGA')) {
    return {
      icon: Package,
      bg: 'bg-amber-50 text-amber-600',
    };
  }
  if (cat.includes('SEGURIDAD') || cat.includes('ACCESO')) {
    return {
      icon: ShieldCheck,
      bg: 'bg-blue-50 text-blue-600',
    };
  }
  return {
    icon: Megaphone,
    bg: 'bg-indigo-50 text-indigo-600',
  };
}

export function NotificationsPopover() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [isPending, startTransition] = useTransition();

  const { isSupported, isSubscribed, subscribe, isLoading: pushLoading } =
    usePushNotifications();

  async function loadNotifications() {
    try {
      const res = await getMyNotificationsAction({ limit: 20 });
      if (res.success && res.notifications) {
        setNotifications(res.notifications);
        setUnreadCount(res.unreadCount);
      }
    } catch (err) {
      console.warn('Error cargando notificaciones:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadNotifications();
    // Sondeo suave cada 45 segundos para mantener al día la campana
    const interval = setInterval(loadNotifications, 45000);
    return () => clearInterval(interval);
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
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Notificaciones ${
            unreadCount > 0 ? `(${unreadCount} no leídas)` : ''
          }`}
          className="relative flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl border border-slate-200/80 bg-white/80 text-slate-600 shadow-[0_4px_16px_rgba(15,23,42,0.04)] backdrop-blur-xl transition hover:border-blue-300 hover:text-blue-600 hover:bg-white active:scale-95"
        >
          <Bell size={18} />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white shadow-sm ring-2 ring-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-[92vw] sm:w-[400px] max-h-[82vh] p-0 flex flex-col rounded-3xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden"
      >
        {/* ENCABEZADO */}
        <div className="flex items-center justify-between border-b border-slate-100 p-4 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-slate-900">
              Notificaciones
            </span>
            {unreadCount > 0 && (
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                {unreadCount} nuevas
              </span>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllAsRead}
              disabled={isPending}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-blue-600 transition"
            >
              <CheckCheck size={14} />
              <span>Marcar todas</span>
            </button>
          )}
        </div>

        {/* MINI BANNER: ACTIVAR NOTIFICACIONES PUSH NATIVAS */}
        {isSupported && !isSubscribed && (
          <div className="border-b border-blue-100 bg-blue-50/70 p-3 sm:p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                <BellRing size={15} />
              </span>
              <p className="text-[11px] font-medium text-slate-700 leading-tight">
                Activa las alertas en tu celular para no perderte avisos importantes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => subscribe()}
              disabled={pushLoading}
              className="shrink-0 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition active:scale-95 disabled:opacity-60 flex items-center gap-1.5"
            >
              {pushLoading && <Loader2 size={12} className="animate-spin" />}
              <span>Activar</span>
            </button>
          </div>
        )}

        {/* LISTADO DE NOTIFICACIONES */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 overscroll-contain max-h-[50vh]">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 text-slate-400 gap-2">
              <Loader2 size={24} className="animate-spin text-blue-600" />
              <p className="text-xs">Cargando avisos...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 mb-2">
                <Bell size={20} />
              </div>
              <p className="text-xs font-bold text-slate-700">
                Estás al día
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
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
                  className={`group relative flex items-start gap-3 p-3.5 transition-colors cursor-pointer hover:bg-slate-50/80 ${
                    !item.isRead ? 'bg-blue-50/30 font-medium' : 'bg-white'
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
                      <p className="truncate text-xs font-bold text-slate-900 leading-snug">
                        {item.title}
                      </p>
                      <span className="shrink-0 text-[10px] text-slate-400 whitespace-nowrap">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>

                    <p className="mt-0.5 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {item.message}
                    </p>

                    <div className="mt-1.5 flex items-center justify-between">
                      <span className="inline-block rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600 uppercase tracking-wider">
                        {item.category}
                      </span>

                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={(e) => handleMarkAsRead(item.id, e)}
                          title="Marcar como leída"
                          className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition"
                        >
                          <Check size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* INDICADOR NO LEÍDO */}
                  {!item.isRead && (
                    <span className="absolute left-1.5 top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-blue-600" />
                  )}
                </div>
              );
            })
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
