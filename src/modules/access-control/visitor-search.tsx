'use client';

import { FormEvent, useState } from 'react';
import { searchVisitorPasses } from './qr';

export function VisitorSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Array<{ pass: { visitorName: string; vehiclePlates: string | null; accessType: 'PEDESTRIAN' | 'VEHICLE'; validUntil: Date; status: 'ACTIVE' | 'REVOKED' | 'EXPIRED' }; unitNumber: string; residentName: string }>>([]);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setError(''); try { setResults(await searchVisitorPasses(query)); } catch (nextError) { setError(nextError instanceof Error ? nextError.message : 'No fue posible buscar.'); } }
  return <section className="mt-6 rounded-2xl border border-slate-700 bg-slate-900 p-6"><h2 className="text-xl font-semibold">Buscar visitantes / placas</h2><form onSubmit={submit} className="mt-4 flex gap-2"><input required value={query} onChange={(event) => setQuery(event.target.value)} className="min-w-0 flex-1 rounded-lg bg-slate-800 p-3" placeholder="Nombre del visitante" /><button className="rounded-lg border border-slate-600 px-4 hover:border-sky-400">Buscar</button></form>{error && <p className="mt-3 text-sm text-rose-300">{error}</p>}<div className="mt-4 space-y-2">{results.map(({ pass, unitNumber, residentName }) => <article key={`${pass.visitorName}-${pass.validUntil.toISOString()}`} className="rounded-lg bg-slate-800 p-3 text-sm"><p className="font-semibold">{pass.visitorName} · {unitNumber}</p><p className="text-slate-400">{pass.vehiclePlates ?? 'Peatonal'} · Residente: {residentName}</p><p className="text-xs text-slate-500">{pass.status} · válido hasta {pass.validUntil.toLocaleString('es-MX')}</p></article>)}</div></section>;
}
