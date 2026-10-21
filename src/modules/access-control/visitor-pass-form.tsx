'use client';

import { FormEvent, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { createVisitorPass } from './qr';

export function VisitorPassForm({ unitId }: { unitId: string }) {
  const [pass, setPass] = useState<{ token: string; visitorName: string; validUntil: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    try { const result = await createVisitorPass({ unitId, visitorName: String(form.get('visitorName')), vehiclePlates: String(form.get('vehiclePlates') ?? ''), accessType: String(form.get('accessType')) as 'PEDESTRIAN' | 'VEHICLE', validFrom: String(form.get('validFrom')), validUntil: String(form.get('validUntil')) }); setPass(result); } catch (nextError) { setError(nextError instanceof Error ? nextError.message : 'No fue posible generar el pase.'); } finally { setBusy(false); }
  }
  return <div className="grid gap-6 md:grid-cols-2"><form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-700 bg-slate-900 p-6"><label className="block text-sm text-slate-300">Nombre del visitante<input required name="visitorName" className="mt-1 w-full rounded-lg bg-slate-800 p-3" maxLength={120} /></label><label className="block text-sm text-slate-300">Tipo de acceso<select name="accessType" className="mt-1 w-full rounded-lg bg-slate-800 p-3"><option value="PEDESTRIAN">Peatonal</option><option value="VEHICLE">Vehicular</option></select></label><label className="block text-sm text-slate-300">Placas<input name="vehiclePlates" className="mt-1 w-full rounded-lg bg-slate-800 p-3 uppercase" maxLength={15} /></label><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm text-slate-300">Desde<input required name="validFrom" type="datetime-local" className="mt-1 w-full rounded-lg bg-slate-800 p-3" /></label><label className="text-sm text-slate-300">Hasta<input required name="validUntil" type="datetime-local" className="mt-1 w-full rounded-lg bg-slate-800 p-3" /></label></div>{error && <p className="rounded-lg bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}<button disabled={busy} className="w-full rounded-lg bg-sky-500 px-4 py-3 font-semibold text-slate-950 disabled:opacity-50">{busy ? 'Generando…' : 'Generar pase de invitado'}</button></form>{pass && <section className="rounded-2xl border border-emerald-500/30 bg-slate-900 p-6 text-center"><h2 className="text-xl font-semibold text-emerald-300">Pase listo para compartir</h2><p className="mt-2 text-slate-300">{pass.visitorName}</p><div className="mx-auto mt-5 w-fit rounded-xl bg-white p-4"><QRCodeSVG value={pass.token} size={210} includeMargin /></div><p className="mt-4 text-xs text-slate-400">Válido hasta {new Date(pass.validUntil).toLocaleString('es-MX')}</p><button type="button" onClick={() => navigator.clipboard.writeText(pass.token)} className="mt-4 rounded-lg border border-slate-600 px-4 py-2 text-sm hover:border-sky-400">Copiar token</button></section>}</div>;
}
