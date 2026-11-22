'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCheck,
  CheckCircle2,
  Eye,
  Megaphone,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { markAllAsReadAction, markAsReadAction } from '@/modules/notifications/actions';
import {
  resolveSafeResidentActionUrl,
  type ResidentAnnouncement,
} from './announcements';

export function ResidentAnnouncementsHistory({
  initialItems,
  clusterName,
}: {
  initialItems: ResidentAnnouncement[];
  clusterName: string;
}) {
  const [items, setItems] = useState<ResidentAnnouncement[]>(initialItems);
  const [selected, setSelected] = useState<ResidentAnnouncement | null>(null);
  const [filter, setFilter] = useState<string>('ALL');
  const [, startTransition] = useTransition();

  const unreadCount = items.filter((item) => !item.isRead).length;

  const categories = Array.from(
    new Set(initialItems.map((i) => i.category).filter(Boolean))
  ) as string[];

  const filteredItems = items.filter((item) => {
    if (filter === 'ALL') return true;
    if (filter === 'URGENT') return item.urgent;
    if (filter === 'UNREAD') return !item.isRead;
    return item.category === filter;
  });

  function markOneRead(id: string) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isRead: true } : item))
    );
    startTransition(async () => {
      await markAsReadAction(id);
    });
  }

  function handleOpenDetail(item: ResidentAnnouncement) {
    setSelected(item);
    if (!item.isRead) {
      markOneRead(item.id);
    }
  }

  function handleMarkAllRead() {
    setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
    startTransition(async () => {
      await markAllAsReadAction();
    });
  }

  const safeActionUrl = resolveSafeResidentActionUrl(selected?.actionUrl);

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-24 text-slate-900 dark:text-slate-100">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-1">
        <div>
          <Link
            href="/residente"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-bold text-slate-700 dark:text-slate-300 liquid-glass-subtle hover:bg-white dark:hover:bg-slate-800 active:scale-95 transition-all liquid-pill shadow-xs mb-2"
          >
            <ArrowLeft size={14} />
            <span>Volver al Inicio</span>
          </Link>
          <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 liquid-glass-subtle border border-emerald-500/20 text-[10px] font-bold uppercase tracking-[0.2em] text-[#00875a] dark:text-emerald-400 ml-2 mb-2">
            <span>Comunidad</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span>Avisos</span>
          </div>
          <h1 className="mt-1 text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Comunicados y Avisos
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 md:text-sm">
            {clusterName} · Avisos oficiales enviados por la administración de tu privada.
          </p>
        </div>

        {unreadCount > 0 && (
          <Button
            type="button"
            variant="outline"
            onClick={handleMarkAllRead}
            className="min-h-[44px] rounded-full border-slate-300/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 shadow-xs liquid-pill"
          >
            <CheckCheck size={15} className="mr-1.5 text-emerald-600 dark:text-emerald-400" />
            <span>Marcar todos como leídos ({unreadCount})</span>
          </Button>
        )}
      </header>

      {/* FILTROS TIPO CÁPSULA iOS */}
      <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-full bg-slate-200/70 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 backdrop-blur-xl">
        <button
          type="button"
          onClick={() => setFilter('ALL')}
          className={`min-h-[36px] rounded-full px-3.5 text-xs transition-all ${
            filter === 'ALL'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-semibold'
              : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 font-medium'
          }`}
        >
          Todos ({items.length})
        </button>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => setFilter('UNREAD')}
            className={`min-h-[36px] rounded-full px-3.5 text-xs transition-all ${
              filter === 'UNREAD'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-semibold'
                : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 font-medium'
            }`}
          >
            No leídos ({unreadCount})
          </button>
        )}

        <button
          type="button"
          onClick={() => setFilter('URGENT')}
          className={`min-h-[36px] rounded-full px-3.5 text-xs transition-all ${
            filter === 'URGENT'
              ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20 font-semibold'
              : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 font-medium'
          }`}
        >
          Urgentes
        </button>

        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`min-h-[36px] rounded-full px-3.5 text-xs transition-all ${
              filter === cat
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-semibold'
                : 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 font-medium'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <Card className="flex flex-col items-center justify-center rounded-[2.5rem] border border-dashed border-slate-300/80 dark:border-slate-700 liquid-glass p-12 text-center shadow-xs">
          <span className="grid h-14 w-14 place-items-center rounded-3xl bg-blue-500/15 border border-blue-400/30 text-blue-700 dark:text-blue-400 mb-2">
            <Megaphone size={26} />
          </span>
          <h2 className="mt-3 text-base font-extrabold text-slate-900 dark:text-white">
            No hay comunicados en esta categoría
          </h2>
          <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
            {filter === 'ALL'
              ? 'Cuando la administración publique avisos o notificaciones para tu privada aparecerán aquí.'
              : 'No se encontraron comunicados que coincidan con el filtro seleccionado.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              onClick={() => handleOpenDetail(item)}
              className={`cursor-pointer rounded-[2rem] p-5 sm:p-6 transition-all liquid-glass hover:scale-[1.005] hover:shadow-md border border-white/80 dark:border-white/10 ${
                item.urgent && !item.isRead
                  ? 'border-rose-400/40 bg-rose-50/80 dark:bg-rose-950/30'
                  : !item.isRead
                  ? 'border-blue-400/30 bg-blue-50/50 dark:bg-blue-950/30'
                  : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {!item.isRead && (
                    <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse" aria-label="No leído" />
                  )}
                  {item.urgent && (
                    <Badge
                      variant="outline"
                      className="border-rose-400/30 bg-rose-100/80 text-[10px] font-bold text-rose-800 dark:bg-rose-950/50 dark:text-rose-300 liquid-pill"
                    >
                      <AlertTriangle size={11} className="mr-1" />
                      Urgente
                    </Badge>
                  )}
                  {item.category && (
                    <Badge
                      variant="outline"
                      className="border-slate-300/70 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-[10px] font-bold text-slate-700 dark:text-slate-300 liquid-pill"
                    >
                      {item.category}
                    </Badge>
                  )}
                </div>

                {item.createdAt && (
                  <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    {new Date(item.createdAt).toLocaleString('es-MX', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                )}
              </div>

              <h2 className="mt-2 text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">{item.title}</h2>
              <p className="mt-1 line-clamp-2 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {item.message}
              </p>

              <div className="mt-3.5 flex items-center justify-between pt-2 border-t border-slate-200/40 dark:border-slate-800/60">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 dark:text-blue-400">
                  <Eye size={13} />
                  <span>Leer comunicado completo</span>
                </span>
                {item.isRead && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">
                    <CheckCircle2 size={12} />
                    <span>Leído</span>
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* MODAL DE DETALLE APPLE SHEET */}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-[2.5rem] p-6 sm:max-w-lg liquid-glass-elevated border border-white/85 dark:border-white/10 shadow-2xl backdrop-blur-3xl">
          {selected && (
            <>
              <DialogHeader className="text-left pr-6">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-blue-500/15 border border-blue-400/30 text-blue-700 dark:text-blue-400">
                    <Megaphone size={18} />
                  </span>
                  {selected.category && (
                    <Badge
                      variant="outline"
                      className="border-slate-300/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-xs font-bold text-slate-700 dark:text-slate-300 liquid-pill"
                    >
                      {selected.category}
                    </Badge>
                  )}
                  {selected.urgent && (
                    <Badge
                      variant="outline"
                      className="border-rose-400/40 bg-rose-50/90 text-xs font-bold text-rose-800 dark:bg-rose-950/50 dark:text-rose-300 liquid-pill"
                    >
                      Aviso Urgente
                    </Badge>
                  )}
                </div>
                <DialogTitle className="text-xl font-extrabold text-slate-900 dark:text-white leading-snug">
                  {selected.title}
                </DialogTitle>
                <DialogDescription className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                  <Calendar size={12} />
                  <span>
                    {selected.createdAt
                      ? new Date(selected.createdAt).toLocaleString('es-MX', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })
                      : 'Comunicado oficial de la administración'}
                  </span>
                </DialogDescription>
              </DialogHeader>

              <div className="my-3 rounded-2xl border border-white/60 dark:border-white/10 bg-white/50 dark:bg-slate-800/50 backdrop-blur-md p-4 text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                {selected.message}
              </div>

              <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-1">
                {safeActionUrl && (
                  <Button
                    asChild
                    variant="outline"
                    className="min-h-[44px] rounded-full border-blue-300 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/40 font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 liquid-pill"
                  >
                    <Link href={safeActionUrl as never}>
                      <span>Ir a la sección</span>
                      <ArrowRight size={15} className="ml-1.5" />
                    </Link>
                  </Button>
                )}

                <Button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="min-h-[44px] rounded-full bg-slate-900 dark:bg-white px-6 font-bold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 liquid-pill"
                >
                  Cerrar
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

