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
      className="w-full rounded-3xl bg-gradient-to-br from-[#0B1A2D] to-[#1E3C60] p-4 text-white shadow-md md:p-6"
    >
      <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-blue-200">Acceso rápido</p>

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 flex min-h-[72px] w-full items-center justify-center gap-3 rounded-2xl bg-white px-5 py-4 text-base font-bold text-[#0B1A2D] shadow-sm transition active:scale-[0.98]"
      >
        <QrCode size={28} strokeWidth={1.8} aria-hidden />
        Ver Carnet QR
      </button>

      <Link
        href="/residente/qr?tab=pases&nuevo=1"
        className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-white/30 bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/15 active:scale-[0.98]"
      >
        <UserPlus size={18} aria-hidden />
        Nuevo Pase de Visita
      </Link>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-sm mx-auto p-4 rounded-3xl overflow-hidden max-h-[92dvh] overflow-y-auto gap-3">
          <DialogHeader className="pr-8 text-left">
            <DialogTitle className="text-base font-bold text-slate-900">Carnet Digital</DialogTitle>
            <DialogDescription className="text-xs text-slate-500 break-words">
              Muestra este código dinámico en el acceso de tu privada.
            </DialogDescription>
          </DialogHeader>
          {open && <ResidentQrCard {...props} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}
