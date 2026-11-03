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
  const [, startTransition] = useTransition();

  const unreadCount = items.filter((item) => !item.isRead).length;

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
    <div className="mx-auto max-w-4xl space-y-6 pb-12">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/residente"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 mb-1"
          >
            <ArrowLeft size={14} />
            Volver al Inicio
          </Link>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-700">
            QoreLiving · Comunidad
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl">
            Comunicados y Avisos
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 md:text-sm">
            {clusterName} · Avisos oficiales enviados por la administración de tu privada.
          </p>
        </div>

        {unreadCount > 0 && (
          <Button
            type="button"
            variant="outline"
            onClick={handleMarkAllRead}
            className="min-h-[44px] rounded-2xl border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <CheckCheck size={15} className="mr-1.5 text-emerald-600" />
            Marcar todos como leídos ({unreadCount})
          </Button>
        )}
      </header>

      {items.length === 0 ? (
        <Card className="flex flex-col items-center justify-center rounded-3xl border-slate-200/80 bg-white p-10 text-center shadow-sm">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
            <Megaphone size={26} />
          </span>
          <h2 className="mt-3 text-base font-bold text-slate-800">
            Aún no hay comunicados registrados
          </h2>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Cuando la administración publique avisos o notificaciones para tu privada aparecerán en esta bandeja.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <article
              key={item.id}
              onClick={() => handleOpenDetail(item)}
              className={`cursor-pointer rounded-2xl border p-4 shadow-sm transition hover:shadow-md ${
                item.urgent && !item.isRead
                  ? 'border-rose-200 bg-rose-50/70'
                  : !item.isRead
                  ? 'border-blue-200 bg-blue-50/40'
                  : 'border-slate-200/80 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {!item.isRead && (
                    <span className="h-2 w-2 rounded-full bg-blue-600" aria-label="No leído" />
                  )}
                  {item.urgent && (
                    <Badge
                      variant="outline"
                      className="border-rose-200 bg-rose-50 text-[10px] font-bold text-rose-700"
                    >
                      <AlertTriangle size={11} className="mr-1" />
                      Urgente
                    </Badge>
                  )}
                  {item.category && (
                    <Badge
                      variant="outline"
                      className="border-slate-200 bg-slate-50 text-[10px] font-semibold text-slate-600"
                    >
                      {item.category}
                    </Badge>
                  )}
                </div>

                {item.createdAt && (
                  <span className="text-[11px] font-medium text-slate-400">
                    {new Date(item.createdAt).toLocaleString('es-MX', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                )}
              </div>

              <h2 className="mt-2 text-base font-bold text-slate-900">{item.title}</h2>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                {item.message}
              </p>

              <div className="mt-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                  <Eye size={13} />
                  Leer comunicado completo
                </span>
                {item.isRead && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                    <CheckCircle2 size={12} />
                    Leído
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl p-5 sm:max-w-lg">
          {selected && (
            <>
              <DialogHeader className="text-left">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Megaphone size={16} />
                  </span>
                  {selected.category && (
                    <Badge
                      variant="outline"
                      className="border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700"
                    >
                      {selected.category}
                    </Badge>
                  )}
                  {selected.urgent && (
                    <Badge
                      variant="outline"
                      className="border-rose-200 bg-rose-50 text-xs font-bold text-rose-700"
                    >
                      Aviso Urgente
                    </Badge>
                  )}
                </div>
                <DialogTitle className="text-lg font-extrabold text-slate-900 leading-snug">
                  {selected.title}
                </DialogTitle>
                <DialogDescription className="flex items-center gap-1.5 text-xs text-slate-500 pt-0.5">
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

              <div className="my-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
                {selected.message}
              </div>

              <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                {safeActionUrl && (
                  <Button
                    asChild
                    variant="outline"
                    className="min-h-[44px] rounded-xl border-blue-200 bg-blue-50/70 font-semibold text-blue-700 hover:bg-blue-100"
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
                  className="min-h-[44px] rounded-xl bg-slate-900 px-5 font-bold text-white hover:bg-slate-800"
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

