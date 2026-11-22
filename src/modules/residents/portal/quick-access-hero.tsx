'use client';

import { useState } from 'react';
import Link from 'next/link';
import { QrCode, UserPlus } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ResidentQrCard } from '@/modules/access-control/qr-card';

export interface QuickAccessHeroProps {
  unitId: string;
  userId: string;
  residentName: string;
  unitNumber: string;
  clusterName: string;
  isSolvent: boolean;
  currentBalance: string;
  initialToken: string;
}

/** Hero de "Acceso Rápido": carnet QR dinámico en modal y atajo a nuevo pase de visita. */
export function QuickAccessHero(props: QuickAccessHeroProps) {
  const [open, setOpen] = useState(false);

  return (
    <section
      aria-label="Acceso rápido"
      className="relative w-full overflow-hidden rounded-[1.75rem] sm:rounded-[2.25rem] border border-white/25 bg-gradient-to-br from-[#0b1b30]/95 via-[#0e2a4a]/90 to-[#005a3c]/90 p-4 sm:p-5 md:p-7 text-white shadow-xl backdrop-blur-2xl"
    >
      {/* Resplandor orgánico de fondo */}
      <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-emerald-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-12 -left-12 h-44 w-44 rounded-full bg-sky-500/20 blur-3xl" />

      <div className="relative z-10">
        <div className="flex items-center justify-between">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 sm:px-3 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-300 backdrop-blur-md border border-white/15">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Acceso Rápido PWA
          </p>
          <span className="text-xs font-medium text-white/70">
            {props.unitNumber}
          </span>
        </div>

        {/* Acciones compactas: lado a lado (2 cols) en móvil, fila espaciosa en tablet/desktop */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:flex sm:flex-row sm:gap-3">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex min-h-[48px] sm:min-h-[58px] sm:flex-1 items-center justify-center gap-2 sm:gap-3 rounded-2xl bg-white px-3 sm:px-5 py-2.5 sm:py-3.5 text-xs sm:text-base font-bold text-slate-900 shadow-md transition-all hover:bg-white/95 active:scale-[0.98] liquid-pill cursor-pointer"
          >
            <span className="grid h-7 w-7 sm:h-9 sm:w-9 place-items-center rounded-xl bg-slate-100 text-slate-900 shrink-0">
              <QrCode size={17} className="sm:w-[20px] sm:h-[20px]" strokeWidth={2.2} aria-hidden />
            </span>
            <span className="truncate">
              <span className="sm:hidden">Carnet QR</span>
              <span className="hidden sm:inline">Ver Carnet QR</span>
            </span>
          </button>

          <Link
            href="/residente/qr?tab=pases&nuevo=1"
            className="flex min-h-[48px] sm:min-h-[58px] items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-white/20 bg-white/10 px-3 sm:px-5 py-2.5 sm:py-3.5 text-xs sm:text-sm font-semibold text-white backdrop-blur-md transition-all hover:bg-white/15 active:scale-[0.98] sm:min-w-[200px] liquid-pill"
          >
            <UserPlus size={16} className="sm:w-[18px] sm:h-[18px] shrink-0" aria-hidden />
            <span className="truncate">
              <span className="sm:hidden">Nuevo Pase</span>
              <span className="hidden sm:inline">Nuevo Pase de Visita</span>
            </span>
          </Link>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-sm mx-auto p-4 sm:p-5 rounded-[2.5rem] overflow-hidden max-h-[92dvh] overflow-y-auto gap-3 liquid-glass-elevated border border-white/80 dark:border-white/10 shadow-2xl">
          <DialogHeader className="pr-8 text-left">
            <DialogTitle className="text-lg font-extrabold text-slate-900 dark:text-white">Carnet Digital</DialogTitle>
            <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 break-words">
              Muestra este código dinámico en el acceso de tu privada.
            </DialogDescription>
          </DialogHeader>
          {open && <ResidentQrCard {...props} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}
