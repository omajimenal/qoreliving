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

export function FeatureFlagsMatrix({
  clusterId,
  initialFlags,
}: {
  clusterId: string;
  initialFlags: Record<SupportedFeatureFlag, boolean>;
}) {
  const [values, setValues] = useState(initialFlags);
  const [pendingKey, setPendingKey] = useState<SupportedFeatureFlag | null>(null);
  const [, startTransition] = useTransition();

  const onToggle = (key: SupportedFeatureFlag) => {
    const enabled = !values[key];
    setPendingKey(key);
    startTransition(async () => {
      try {
        await toggleClusterFeatureFlag({ clusterId, flagKey: key, enabled });
        setValues((current) => ({ ...current, [key]: enabled }));
      } finally {
        setPendingKey(null);
      }
    });
  };

  return (
    <div className="overflow-hidden rounded-[2.25rem] liquid-glass divide-y divide-slate-200/50 dark:divide-white/10">
      {flags.map(({ key, label, description }) => {
        const isEnabled = values[key];
        const isPending = pendingKey === key;

        return (
          <div
            key={key}
            className="flex items-center justify-between gap-4 p-4 sm:p-5 transition-colors hover:bg-white/40 dark:hover:bg-white/5"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <span
                className={`mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-2xl transition-colors ${
                  isEnabled
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'bg-slate-200/60 dark:bg-white/10 text-slate-400 dark:text-slate-500'
                }`}
              >
                <Power size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                  {label}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {description}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={isEnabled}
              aria-label={`Alternar ${label}`}
              disabled={pendingKey !== null}
              onClick={() => onToggle(key)}
              className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50 min-h-[44px] ${
                isEnabled ? 'bg-emerald-600' : 'bg-slate-300/80 dark:bg-white/20'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out flex items-center justify-center ${
                  isEnabled ? 'translate-x-7' : 'translate-x-1'
                }`}
              >
                {isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500" />
                ) : isEnabled ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : null}
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
