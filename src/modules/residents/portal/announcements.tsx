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
        className="flex items-center justify-between gap-2 rounded-[1.75rem] p-4 text-xs text-slate-500 liquid-glass-subtle"
      >
        <div className="flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" aria-hidden />
          <span>Sin comunicados pendientes por leer.</span>
        </div>
        {showHistoryLink && (
          <Link
            href={'/residente/comunicados' as never}
            className="font-bold text-blue-700 hover:underline shrink-0"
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
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          <BellRing size={14} aria-hidden />
          <span>Comunicados</span>
          <span className="rounded-full bg-rose-500/15 border border-rose-500/25 px-2 py-0.5 text-[10px] font-bold text-rose-700">
            {visible.length} sin leer
          </span>
        </h2>
        {showHistoryLink && (
          <Link
            href={'/residente/comunicados' as never}
            className="text-xs font-bold text-blue-700 hover:underline"
          >
            Ver todos
          </Link>
        )}
      </div>

      {visible.map((item) => (
        <article
          key={item.id}
          className={`flex items-start gap-3.5 rounded-[1.75rem] p-4 transition-all liquid-glass hover:shadow-md ${
            item.urgent ? 'border-rose-400/40 bg-rose-50/70' : ''
          }`}
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {item.urgent && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-800">
                  <AlertTriangle size={11} />
                  Urgente
                </span>
              )}
              {item.category && (
                <span className="rounded-full bg-white/60 border border-slate-200/60 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                  {item.category}
                </span>
              )}
            </div>

            <p className={`mt-1.5 text-sm font-bold ${item.urgent ? 'text-rose-950' : 'text-slate-900'}`}>
              {item.title}
            </p>
            <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{item.message}</p>

            <button
              type="button"
              onClick={() => openDetail(item)}
              className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:text-blue-800 active:scale-95 transition-all"
            >
              <Eye size={13} />
              <span>Ver detalle</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => dismiss(item.id)}
            aria-label="Descartar aviso"
            className="grid min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-2xl text-slate-400 hover:bg-white/70 hover:text-slate-700 active:scale-95 transition-all"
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
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-[2.5rem] p-6 sm:max-w-lg liquid-glass-elevated border border-white/80 shadow-2xl">
          {selected && (
            <>
              <DialogHeader className="text-left">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-blue-500/15 border border-blue-400/30 text-blue-700">
                    <Megaphone size={18} />
                  </span>
                  {selected.category && (
                    <Badge
                      variant="outline"
                      className="border-slate-200/80 bg-white/70 text-xs font-semibold text-slate-700 liquid-pill"
                    >
                      {selected.category}
                    </Badge>
                  )}
                  {selected.urgent && (
                    <Badge
                      variant="outline"
                      className="border-rose-300 bg-rose-50/80 text-xs font-bold text-rose-700 liquid-pill"
                    >
                      Aviso Urgente
                    </Badge>
                  )}
                </div>
                <DialogTitle className="text-xl font-extrabold text-slate-900 leading-snug">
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

              <div className="my-3 rounded-2xl border border-white/60 bg-white/40 backdrop-blur-md p-4 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
                {selected.message}
              </div>

              <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-1">
                {safeActionUrl && (
                  <Button
                    asChild
                    variant="outline"
                    className="min-h-[44px] rounded-2xl border-blue-300 bg-blue-50/70 font-semibold text-blue-700 hover:bg-blue-100 liquid-pill"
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
                  className="min-h-[44px] rounded-2xl bg-slate-900 px-6 font-bold text-white hover:bg-slate-800 liquid-pill"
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
