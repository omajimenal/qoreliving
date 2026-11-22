'use client';

import { useEffect, useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Card, CardContent } from '@/components/ui/card';
import { generateResidentDynamicQR } from './qr';

type ResidentQrCardProps = {
  unitId: string;
  userId: string;
  residentName: string;
  unitNumber: string;
  clusterName: string;
  isSolvent: boolean;
  currentBalance: string;
  initialToken: string;
};

export function ResidentQrCard({
  unitId,
  userId,
  residentName,
  unitNumber,
  clusterName,
  isSolvent,
  currentBalance,
  initialToken,
}: ResidentQrCardProps) {
  const [token, setToken] = useState(initialToken);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    const refresh = async () => {
      try {
        const nextToken = await generateResidentDynamicQR(unitId, userId);
        if (mounted) {
          setToken(nextToken);
          setSecondsLeft(60);
          setError('');
        }
      } catch (nextError) {
        if (mounted) {
          setError(
            nextError instanceof Error
              ? nextError.message
              : 'No fue posible actualizar el código.'
          );
        }
      }
    };
    const countdown = window.setInterval(
      () => setSecondsLeft((value) => (value > 0 ? value - 1 : 0)),
      1000
    );
    const refreshTimer = window.setInterval(refresh, 45000);
    return () => {
      mounted = false;
      window.clearInterval(countdown);
      window.clearInterval(refreshTimer);
    };
  }, [unitId, userId]);

  return (
    <div className="w-full max-w-sm mx-auto overflow-hidden">
      {/* TARJETA TIPO APPLE WALLET PASS */}
      <Card className="w-full overflow-hidden rounded-[2.25rem] border border-white/80 dark:border-white/10 bg-white/95 dark:bg-slate-900/90 shadow-xl py-0 gap-0 backdrop-blur-2xl">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#0b1b30] via-[#0e2a4a] to-[#005a3c] p-5 text-white">
          {/* Brillo especular superior */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
          <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-emerald-400/20 blur-2xl" />

          <div className="flex items-center justify-between">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300 backdrop-blur-md border border-white/15">
              <span>QoreLiving</span>
              <span className="text-white/40">·</span>
              <span>Carnet Digital</span>
            </p>
            <span className="text-[11px] font-semibold text-white/70">
              {unitNumber}
            </span>
          </div>

          <h2 className="mt-3 text-xl font-extrabold leading-snug tracking-tight text-white break-words">
            {residentName}
          </h2>
          <p className="mt-0.5 text-xs font-medium text-emerald-100/80 break-words">
            {clusterName}
          </p>
        </div>

        <CardContent className="p-5">
          <div
            role="status"
            className={`w-full rounded-2xl border px-3.5 py-2.5 text-xs font-bold text-center flex flex-wrap items-center justify-center gap-1.5 break-words whitespace-normal shadow-xs liquid-pill ${
              isSolvent
                ? 'border-emerald-500/30 bg-emerald-50/90 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-500/40'
                : 'border-rose-500/30 bg-rose-50/90 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-500/40'
            }`}
          >
            {isSolvent ? (
              <>
                <ShieldCheck size={16} className="shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span>● Al corriente · Acceso Autorizado</span>
              </>
            ) : (
              <>
                <ShieldAlert size={16} className="shrink-0 text-rose-700 dark:text-rose-400" />
                <span>
                  ● Acceso Restringido · Adeudo vencido de ${Number(currentBalance).toFixed(2)} MXN
                </span>
              </>
            )}
          </div>

          {/* SUPERFICIE DE ALTO CONTRASTE PARA LECTURA QR EN CASETA */}
          <div className="mt-4 flex items-center justify-center rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/60 p-4 shadow-inner">
            <div className="rounded-2xl bg-white p-3 shadow-sm border border-slate-200/90">
              <QRCodeSVG
                value={token}
                size={196}
                level="M"
                includeMargin
                className="h-auto max-w-full"
              />
            </div>
          </div>

          <div className="mt-4 text-center">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 break-words">
              Código dinámico TOTP · Se actualiza automáticamente
            </p>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full transition-all duration-1000 ease-linear rounded-full ${
                  isSolvent ? 'bg-[#00875a]' : 'bg-blue-600'
                }`}
                style={{ width: `${(secondsLeft / 60) * 100}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] font-bold text-slate-400 dark:text-slate-500">
              Renovación en {secondsLeft}s
            </p>
            {error && (
              <p className="mt-2 text-xs font-semibold text-rose-700 dark:text-rose-400 break-words">{error}</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
