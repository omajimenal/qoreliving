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
      <Card className="w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm py-0 gap-0">
        <div className="bg-gradient-to-br from-[#0B1A2D] via-[#132A45] to-[#1E3C60] px-4 py-4 text-white">
          <p className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.22em] text-blue-200 break-words">
            QoreLiving · Carnet Digital
          </p>
          <h2 className="mt-2 text-lg sm:text-xl font-bold leading-snug break-words">
            {residentName}
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm font-medium text-blue-100/85 break-words">
            {clusterName} · {unitNumber}
          </p>
        </div>

        <CardContent className="p-4">
          <div
            role="status"
            className={`w-full rounded-xl border px-3 py-2.5 text-xs font-semibold text-center flex flex-wrap items-center justify-center gap-1.5 break-words whitespace-normal ${
              isSolvent
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {isSolvent ? (
              <>
                <ShieldCheck size={15} className="shrink-0" />
                <span>Al corriente · Acceso Autorizado</span>
              </>
            ) : (
              <>
                <ShieldAlert size={15} className="shrink-0" />
                <span>
                  Acceso Restringido · Adeudo vencido de ${Number(currentBalance).toFixed(2)} MXN
                </span>
              </>
            )}
          </div>

          <div className="mt-4 flex items-center justify-center rounded-2xl border border-slate-100 bg-slate-50 p-3 sm:p-4">
            <div className="rounded-xl bg-white p-2 shadow-xs border border-slate-200/60">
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
            <p className="text-xs text-slate-500 break-words">
              Código dinámico · se actualiza automáticamente
            </p>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full transition-all duration-1000 ease-linear rounded-full ${
                  isSolvent ? 'bg-emerald-600' : 'bg-blue-600'
                }`}
                style={{ width: `${(secondsLeft / 60) * 100}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] font-medium text-slate-400">
              Renovación en {secondsLeft}s
            </p>
            {error && (
              <p className="mt-2 text-xs text-rose-700 break-words">{error}</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
