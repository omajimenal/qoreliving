'use client';

import { useState, useTransition } from 'react';
import { Check, Loader2, Power } from 'lucide-react';
import { toggleClusterFeatureFlag, type SupportedFeatureFlag } from '@/modules/tenancy/actions';

const flags: Array<{ key: SupportedFeatureFlag; label: string; description: string }> = [
  { key: 'has_amenities', label: 'Módulo de Amenidades', description: 'Permite mostrar espacios comunitarios.' },
  { key: 'amenities_booking_system', label: 'Reservaciones', description: 'Activa la agenda y solicitudes de amenidades.' },
  { key: 'has_security_booth', label: 'Caseta de Vigilancia y Visitas', description: 'Habilita accesos, pases y control de caseta.' },
  { key: 'has_parcel_management', label: 'Módulo de Paquetería', description: 'Habilita registro y entrega de paquetes.' },
  { key: 'has_developer_warranty', label: 'Garantías y Postventa', description: 'Habilita el canal de garantías de obra.' },
  { key: 'enforce_solvency_for_qr', label: 'Bloqueo estricto de QR por mora', description: 'Restringe el carnet digital cuando existe adeudo.' }
];

export function FeatureFlagsMatrix({ clusterId, initialFlags }: { clusterId: string; initialFlags: Record<SupportedFeatureFlag, boolean> }) {
  const [values, setValues] = useState(initialFlags);
  const [pendingKey, setPendingKey] = useState<SupportedFeatureFlag | null>(null);
  const [, startTransition] = useTransition();
  const onToggle = (key: SupportedFeatureFlag) => { const enabled = !values[key]; setPendingKey(key); startTransition(async () => { try { await toggleClusterFeatureFlag({ clusterId, flagKey: key, enabled }); setValues((current) => ({ ...current, [key]: enabled })); } finally { setPendingKey(null); } }); };
  return <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">{flags.map(({ key, label, description }, index) => <div key={key} className={`flex items-center justify-between gap-4 p-5 ${index ? 'border-t border-slate-800' : ''}`}><div className="flex items-start gap-3"><span className={`mt-0.5 grid h-9 w-9 place-items-center rounded-xl ${values[key] ? 'bg-emerald-400/10 text-emerald-300' : 'bg-slate-800 text-slate-500'}`}><Power size={17} /></span><div><p className="font-semibold">{label}</p><p className="mt-1 text-xs text-slate-500">{description}</p></div></div><button type="button" role="switch" aria-checked={values[key]} disabled={pendingKey !== null} onClick={() => onToggle(key)} className={`relative h-7 w-12 shrink-0 rounded-full transition ${values[key] ? 'bg-emerald-500' : 'bg-slate-700'} disabled:opacity-60`}><span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${values[key] ? 'left-6' : 'left-1'}`}>{pendingKey === key ? <Loader2 className="h-5 w-5 animate-spin p-1 text-slate-600" /> : values[key] ? <Check className="h-5 w-5 p-1 text-emerald-600" /> : null}</span></button></div>)}</div>;
}
