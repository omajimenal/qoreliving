'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Calendar,
  CheckCircle2,
  Eye,
  Megaphone,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { markAsReadAction } from '@/modules/notifications/actions';

export interface ResidentAnnouncement {
  id: string;
  title: string;
  message: string;
  urgent: boolean;
  actionUrl: string | null;
  category?: string | null;
  createdAt?: string | null;
  isRead?: boolean;
}

const VALID_RESIDENT_PREFIXES = [
  '/residente',
  '/pases/',
  '/recibos/',
  '/cuenta',
] as const;

export function resolveSafeResidentActionUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  if (
    VALID_RESIDENT_PREFIXES.some(
      (prefix) => trimmed === prefix || trimmed.startsWith(`${prefix}/`) || trimmed.startsWith(`${prefix}?`)
    )
  ) {
    return trimmed;
  }
  return null;
}

/** Comunicados / avisos sin leer con apertura de detalle completo en Modal/Drawer. */
export function ResidentAnnouncements({
  items,
  showHistoryLink = true,
}: {
  items: ResidentAnnouncement[];
  showHistoryLink?: boolean;
}) {
  const [visible, setVisible] = useState(items);
  const [selected, setSelected] = useState<ResidentAnnouncement | null>(null);
  const [, startTransition] = useTransition();

  function dismiss(id: string) {
    setVisible((current) => current.filter((item) => item.id !== id));
    if (selected?.id === id) {
      setSelected(null);
    }
    startTransition(async () => {
      await markAsReadAction(id);
    });
  }

  function openDetail(item: ResidentAnnouncement) {
    setSelected(item);
  }

  if (visible.length === 0) {
    return (
      <section
        aria-label="Comunicados"
        className="flex items-center justify-between gap-2 rounded-[1.75rem] p-4 text-xs text-slate-500 dark:text-slate-400 liquid-glass-subtle dark:border-white/10"
      >
        <div className="flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden />
          <span>Sin comunicados pendientes por leer.</span>
        </div>
        {showHistoryLink && (
          <Link
            href={'/residente/comunicados' as never}
            className="font-bold text-blue-700 dark:text-sky-400 hover:underline shrink-0"
          >
            Ver historial
          </Link>
        )}
      </section>
    );
  }

  const safeActionUrl = resolveSafeResidentActionUrl(selected?.actionUrl);

  return (
    <section aria-label="Comunicados" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <BellRing size={14} aria-hidden />
          <span>Comunicados</span>
          <span className="rounded-full bg-rose-500/15 border border-rose-500/25 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-400">
            {visible.length} sin leer
          </span>
        </h2>
        {showHistoryLink && (
          <Link
            href={'/residente/comunicados' as never}
            className="text-xs font-bold text-blue-700 dark:text-sky-400 hover:underline"
          >
            Ver todos
          </Link>
        )}
      </div>

      {visible.map((item) => (
        <article
          key={item.id}
          className={`flex items-start gap-3.5 rounded-[1.75rem] p-4 transition-all liquid-glass dark:border-white/10 hover:shadow-md ${
            item.urgent ? 'border-rose-400/40 dark:border-rose-500/40 bg-rose-50/70 dark:bg-rose-950/40' : ''
          }`}
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {item.urgent && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-800 dark:text-rose-300">
                  <AlertTriangle size={11} />
                  Urgente
                </span>
              )}
              {item.category && (
                <span className="rounded-full bg-white/60 dark:bg-white/10 border border-slate-200/60 dark:border-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                  {item.category}
                </span>
              )}
            </div>

            <p className={`mt-1.5 text-sm font-bold ${item.urgent ? 'text-rose-950 dark:text-rose-200' : 'text-slate-900 dark:text-white'}`}>
              {item.title}
            </p>
            <p className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">{item.message}</p>

            <button
              type="button"
              onClick={() => openDetail(item)}
              className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-blue-700 dark:text-sky-400 hover:text-blue-800 dark:hover:text-sky-300 active:scale-95 transition-all cursor-pointer"
            >
              <Eye size={13} />
              <span>Ver detalle</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => dismiss(item.id)}
            aria-label="Descartar aviso"
            className="grid min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-2xl text-slate-400 dark:text-slate-500 hover:bg-white/70 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-slate-200 active:scale-95 transition-all cursor-pointer"
          >
            <X size={16} />
          </button>
        </article>
      ))}

      {/* MODAL / DRAWER DE LECTURA COMPLETA DEL COMUNICADO */}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-[2.5rem] p-6 sm:max-w-lg liquid-glass-elevated border border-white/80 dark:border-white/10 shadow-2xl">
          {selected && (
            <>
              <DialogHeader className="text-left">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-blue-500/15 border border-blue-400/30 text-blue-700 dark:text-blue-400">
                    <Megaphone size={18} />
                  </span>
                  {selected.category && (
                    <Badge
                      variant="outline"
                      className="border-slate-200/80 dark:border-white/10 bg-white/70 dark:bg-white/10 text-xs font-semibold text-slate-700 dark:text-slate-300 liquid-pill"
                    >
                      {selected.category}
                    </Badge>
                  )}
                  {selected.urgent && (
                    <Badge
                      variant="outline"
                      className="border-rose-300 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/40 text-xs font-bold text-rose-700 dark:text-rose-300 liquid-pill"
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

              <div className="my-3 rounded-2xl border border-white/60 dark:border-white/10 bg-white/40 dark:bg-white/[0.04] backdrop-blur-md p-4 text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                {selected.message}
              </div>

              <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-1">
                {safeActionUrl && (
                  <Button
                    asChild
                    variant="outline"
                    className="min-h-[44px] rounded-2xl border-blue-300 dark:border-blue-500/30 bg-blue-50/70 dark:bg-blue-950/40 font-semibold text-blue-700 dark:text-sky-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 liquid-pill"
                  >
                    <Link
                      href={safeActionUrl as never}
                      onClick={() => {
                        dismiss(selected.id);
                      }}
                    >
                      <span>Ir a la sección</span>
                      <ArrowRight size={15} className="ml-1.5" />
                    </Link>
                  </Button>
                )}

                <Button
                  type="button"
                  onClick={() => dismiss(selected.id)}
                  className="min-h-[44px] rounded-2xl bg-slate-900 dark:bg-slate-100 px-6 font-bold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white liquid-pill cursor-pointer"
                >
                  <CheckCircle2 size={16} className="mr-1.5" />
                  Entendido (Marcar como leído)
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
