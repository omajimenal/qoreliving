'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { BellRing, CheckCircle2, X } from 'lucide-react';
import { markAsReadAction } from '@/modules/notifications/actions';

export interface ResidentAnnouncement {
  id: string;
  title: string;
  message: string;
  urgent: boolean;
  actionUrl: string | null;
}

/** Comunicados / avisos sin leer. Descartar un aviso lo marca como leído. */
export function ResidentAnnouncements({ items }: { items: ResidentAnnouncement[] }) {
  const [visible, setVisible] = useState(items);
  const [, startTransition] = useTransition();

  function dismiss(id: string) {
    setVisible((current) => current.filter((item) => item.id !== id));
    startTransition(async () => {
      await markAsReadAction(id);
    });
  }

  if (visible.length === 0) {
    return (
      <section
        aria-label="Comunicados"
        className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-3.5 text-xs text-slate-500 shadow-sm"
      >
        <CheckCircle2 size={16} className="text-emerald-600" aria-hidden />
        Sin comunicados pendientes.
      </section>
    );
  }

  return (
    <section aria-label="Comunicados" className="space-y-2">
      <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
        <BellRing size={14} aria-hidden />
        Comunicados
        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] text-rose-700">{visible.length} sin leer</span>
      </h2>
      {visible.map((item) => (
        <article
          key={item.id}
          className={`flex items-start gap-3 rounded-2xl border p-3.5 shadow-sm ${
            item.urgent ? 'border-rose-200 bg-rose-50/80' : 'border-slate-200/80 bg-white'
          }`}
        >
          <div className="min-w-0 flex-1">
            <p className={`text-sm font-bold ${item.urgent ? 'text-rose-900' : 'text-slate-900'}`}>
              {item.urgent && <span className="mr-1.5 text-[10px] uppercase tracking-wide text-rose-700">Urgente ·</span>}
              {item.title}
            </p>
            <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{item.message}</p>
            {item.actionUrl && (
              <Link href={item.actionUrl as never} className="mt-1.5 inline-block text-xs font-semibold text-blue-700">
                Ver detalle
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismiss(item.id)}
            aria-label="Descartar aviso"
            className="grid min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-white/70 hover:text-slate-700"
          >
            <X size={16} />
          </button>
        </article>
      ))}
    </section>
  );
}
