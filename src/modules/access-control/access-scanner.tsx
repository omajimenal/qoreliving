'use client';

import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { verifyAccessQR, verifyVisitorPass } from './qr';

type ScanResult = { allowed: boolean; title: string; detail: string };

export function AccessScanner({ expectedClusterId, heading = 'Escáner de acceso' }: { expectedClusterId: string; heading?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const [token, setToken] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [scanning, setScanning] = useState(false);

  async function validate(value: string) {
    const clean = value.trim(); if (!clean) return;
    let resident;
    try { resident = await verifyAccessQR(clean, expectedClusterId); } catch (error) { setResult({ allowed: false, title: 'ACCESO DENEGADO', detail: error instanceof Error ? error.message : 'Código expirado.' }); return; }
    if (resident.isValid) { setResult({ allowed: true, title: 'ACCESO PERMITIDO', detail: `${resident.residentName} · ${resident.unitNumber} · Titular al corriente` }); return; }
    const visitor = await verifyVisitorPass(clean, expectedClusterId);
    setResult(visitor.isValid ? { allowed: true, title: 'ACCESO PERMITIDO', detail: `Visita: ${visitor.visitorName} · ${visitor.unitNumber} · ${visitor.residentName}` } : { allowed: false, title: 'ACCESO DENEGADO', detail: resident.reason ?? visitor.reason ?? 'Código no válido.' });
  }

  async function startCamera() {
    if (!videoRef.current) return;
    setResult(null); setScanning(true);
    const reader = new BrowserMultiFormatReader();
    controlsRef.current = await reader.decodeFromVideoDevice(undefined, videoRef.current, (decoded) => { if (decoded) { const value = decoded.getText(); setToken(value); void validate(value); controlsRef.current?.stop(); setScanning(false); } });
  }

  useEffect(() => () => { controlsRef.current?.stop(); }, []);

  return <section className="rounded-2xl border border-slate-700 bg-slate-900 p-6"><h2 className="text-xl font-semibold">{heading}</h2><div className="mt-4 overflow-hidden rounded-xl bg-black"><video ref={videoRef} className="aspect-video w-full object-cover" muted playsInline /></div><div className="mt-3 flex gap-3"><button type="button" onClick={() => void startCamera()} className="rounded-lg bg-sky-500 px-4 py-2 font-semibold text-slate-950">{scanning ? 'Escaneando…' : 'Activar cámara'}</button><form className="flex flex-1 gap-2" onSubmit={(event) => { event.preventDefault(); void validate(token); }}><input value={token} onChange={(event) => setToken(event.target.value)} className="min-w-0 flex-1 rounded-lg bg-slate-800 p-2 text-sm" placeholder="Pegar token manual" /><button className="rounded-lg border border-slate-600 px-3 text-sm hover:border-sky-400">Validar</button></form></div>{result && <div className={`mt-5 rounded-xl border p-5 ${result.allowed ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200' : 'border-rose-500/50 bg-rose-500/10 text-rose-200'}`}><p className="text-xl font-black">{result.allowed ? '✓' : '×'} {result.title}</p><p className="mt-2 text-sm">{result.detail}</p></div>}</section>;
}
