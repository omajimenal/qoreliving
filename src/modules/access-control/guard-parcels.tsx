'use client';

import { FormEvent, useRef, useState } from 'react';
import { deliverParcelWithPin, registerIncomingParcel } from './parcels';

type UnitOption = { id: string; unitNumber: string };
type ParcelOption = { id: string; courierName: string; trackingCode: string | null; unitNumber: string; pickupPin: string };

export function GuardParcels({ clusterId, guardId, units, parcels }: { clusterId: string; guardId: string; units: UnitOption[]; parcels: ParcelOption[] }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pendingParcels, setPendingParcels] = useState(parcels);
  const formRef = useRef<HTMLFormElement>(null);
  async function receive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const unitId = String(form.get('unitId'));
    const unit = units.find((option) => option.id === unitId);
    try {
      const result = await registerIncomingParcel({ clusterId, guardId, unitId, courierCompany: String(form.get('courierCompany')), trackingReference: String(form.get('trackingReference') ?? '') });
      setPendingParcels((current) => [{ id: result.id, courierName: String(form.get('courierCompany')), trackingCode: String(form.get('trackingReference') ?? '') || null, unitNumber: unit?.unitNumber ?? 'Casa', pickupPin: result.pickupPin }, ...current]);
      if (formRef.current) formRef.current.reset();
      setMessage(`Paquete registrado exitosamente para ${unit?.unitNumber ?? 'Casa'}. PIN: ${result.pickupPin}`);
    } catch (nextError) { setError(nextError instanceof Error ? nextError.message : 'No fue posible registrar el paquete.'); }
  }
  async function deliver(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    const form = new FormData(event.currentTarget);
    const parcelId = String(form.get('parcelId'));
    try { await deliverParcelWithPin({ parcelId, inputPin: String(form.get('inputPin')), guardId }); setPendingParcels((current) => current.filter((parcel) => parcel.id !== parcelId)); setMessage('Paquete entregado correctamente.'); } catch (nextError) { setError(nextError instanceof Error ? nextError.message : 'No fue posible entregar el paquete.'); }
  }
  return <div className="grid gap-6 lg:grid-cols-2"><form ref={formRef} onSubmit={receive} className="space-y-4 rounded-2xl border border-slate-700 bg-slate-900 p-6"><h2 className="text-xl font-semibold">Registrar paquete recibido</h2><label className="block text-sm text-slate-300">Casa<select required name="unitId" className="mt-1 w-full rounded-lg bg-slate-800 p-3"><option value="">Selecciona una casa</option>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.unitNumber}</option>)}</select></label><label className="block text-sm text-slate-300">Empresa de paquetería<input required name="courierCompany" className="mt-1 w-full rounded-lg bg-slate-800 p-3" placeholder="DHL, Amazon, FedEx…" /></label><label className="block text-sm text-slate-300">Guía / referencia<input name="trackingReference" className="mt-1 w-full rounded-lg bg-slate-800 p-3" /></label><button className="w-full rounded-lg bg-sky-500 px-4 py-3 font-semibold text-slate-950">Registrar y generar PIN</button></form><section className="rounded-2xl border border-slate-700 bg-slate-900 p-6"><h2 className="text-xl font-semibold">Despachar por PIN</h2><div className="mt-4 space-y-3">{pendingParcels.map((parcel) => <form onSubmit={deliver} className="rounded-xl bg-slate-800 p-4" key={parcel.id}><input type="hidden" name="parcelId" value={parcel.id} /><div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{parcel.courierName} · {parcel.unitNumber}</p><p className="text-xs text-slate-400">{parcel.trackingCode ?? 'Sin guía'}</p></div><input required name="inputPin" pattern="[0-9]{4,6}" inputMode="numeric" maxLength={6} className="w-28 rounded-lg bg-slate-950 p-2 text-center text-lg tracking-widest" placeholder="PIN" /></div><button className="mt-3 w-full rounded-lg border border-emerald-500/50 px-3 py-2 text-sm text-emerald-300 hover:bg-emerald-500/10">Validar PIN y entregar</button></form>)}{pendingParcels.length === 0 && <p className="text-sm text-slate-400">No hay paquetes pendientes.</p>}</div></section>{(message || error) && <p aria-live="polite" className={`lg:col-span-2 rounded-xl p-4 text-sm ${error ? 'bg-rose-500/10 text-rose-300' : 'bg-emerald-500/10 text-emerald-300'}`}>{error || message}</p>}</div>;
}
