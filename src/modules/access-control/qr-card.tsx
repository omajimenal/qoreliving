'use client';

import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { generateResidentDynamicQR } from './qr';

type ResidentQrCardProps = { unitId: string; userId: string; residentName: string; unitNumber: string; clusterName: string; isSolvent: boolean; currentBalance: string; initialToken: string };

export function ResidentQrCard({ unitId, userId, residentName, unitNumber, clusterName, isSolvent, currentBalance, initialToken }: ResidentQrCardProps) {
  const [token, setToken] = useState(initialToken);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    const refresh = async () => {
      try {
        const nextToken = await generateResidentDynamicQR(unitId, userId);
        if (mounted) { setToken(nextToken); setSecondsLeft(60); setError(''); }
      } catch (nextError) { if (mounted) setError(nextError instanceof Error ? nextError.message : 'No fue posible actualizar el código.'); }
    };
    const countdown = window.setInterval(() => setSecondsLeft((value) => value > 0 ? value - 1 : 0), 1000);
    const refreshTimer = window.setInterval(refresh, 45000);
    return () => { mounted = false; window.clearInterval(countdown); window.clearInterval(refreshTimer); };
  }, [unitId, userId]);

  return <main className="min-h-screen bg-[#F8FAFC] p-4 text-slate-900 md:p-8"><div className="mx-auto max-w-xl"><Card className="overflow-hidden rounded-3xl border-slate-200/70 bg-white shadow-[0_4px_20px_-4px_rgba(0,0,0,0.06)]"><div className="bg-gradient-to-br from-[#0B1A2D] via-[#132A45] to-[#1E3C60] p-6 text-white"><p className="text-xs font-bold uppercase tracking-[0.3em] text-blue-200">QoreLiving · Carnet Digital</p><h1 className="mt-6 text-2xl font-bold">{residentName}</h1><p className="mt-1 font-medium text-blue-100/80">{clusterName} · {unitNumber}</p></div><CardContent className="p-6"><Badge variant="outline" className={`w-full justify-center rounded-2xl p-4 text-sm font-semibold ${isSolvent ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>{isSolvent ? 'Al corriente · Acceso Autorizado' : `Adeudo pendiente de $${Number(currentBalance).toFixed(2)} MXN · Acceso Restringido`}</Badge><div className="mt-6 grid place-items-center rounded-2xl border border-slate-100 bg-slate-50 p-5"><QRCodeSVG value={token} size={230} level="M" includeMargin /></div><div className="mt-5 text-center"><p className="text-sm text-slate-500">Código dinámico · se actualiza automáticamente</p><div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-blue-600 transition-all" style={{ width: `${(secondsLeft / 60) * 100}%` }} /></div><p className="mt-2 text-xs text-slate-400">Renovación en {secondsLeft}s</p>{error && <p className="mt-3 text-xs text-rose-700">{error}</p>}</div></CardContent></Card></div></main>;
}
