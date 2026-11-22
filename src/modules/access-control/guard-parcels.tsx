'use client';

import { FormEvent, useRef, useState } from 'react';
import { Package, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { deliverParcelWithPin, registerIncomingParcel } from './parcels';
import { Button } from '@/components/ui/button';

type UnitOption = { id: string; unitNumber: string };
type ParcelOption = {
  id: string;
  courierName: string;
  trackingCode: string | null;
  unitNumber: string;
  pickupPin: string;
};

export function GuardParcels({
  clusterId,
  guardId,
  units,
  parcels,
}: {
  clusterId: string;
  guardId: string;
  units: UnitOption[];
  parcels: ParcelOption[];
}) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pendingParcels, setPendingParcels] = useState(parcels);
  const [registering, setRegistering] = useState(false);
  const [deliveringId, setDeliveringId] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  async function receive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    setRegistering(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const unitId = String(form.get('unitId'));
    const unit = units.find((option) => option.id === unitId);

    try {
      const result = await registerIncomingParcel({
        clusterId,
        guardId,
        unitId,
        courierCompany: String(form.get('courierCompany')),
        trackingReference: String(form.get('trackingReference') ?? ''),
      });
      setPendingParcels((current) => [
        {
          id: result.id,
          courierName: String(form.get('courierCompany')),
          trackingCode: String(form.get('trackingReference') ?? '') || null,
          unitNumber: unit?.unitNumber ?? 'Casa',
          pickupPin: result.pickupPin,
        },
        ...current,
      ]);
      if (formRef.current) formRef.current.reset();
      setMessage(
        `Paquete registrado exitosamente para ${unit?.unitNumber ?? 'Casa'}. PIN: ${result.pickupPin}`
      );
    } catch (nextError) {
      setError(
        nextError instanceof Error
          ? nextError.message
          : 'No fue posible registrar el paquete.'
      );
    } finally {
      setRegistering(false);
    }
  }

  async function deliver(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    const form = new FormData(event.currentTarget);
    const parcelId = String(form.get('parcelId'));
    setDeliveringId(parcelId);

    try {
      await deliverParcelWithPin({
        parcelId,
        inputPin: String(form.get('inputPin')),
        guardId,
      });
      setPendingParcels((current) =>
        current.filter((parcel) => parcel.id !== parcelId)
      );
      setMessage('Paquete entregado correctamente al residente.');
    } catch (nextError) {
      setError(
        nextError instanceof Error
          ? nextError.message
          : 'No fue posible entregar el paquete.'
      );
    } finally {
      setDeliveringId(null);
    }
  }

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-2 gap-5 w-full">
      {/* 1. Formulario de Registro */}
      <form
        ref={formRef}
        onSubmit={receive}
        className="w-full space-y-4 liquid-glass rounded-[2.25rem] p-6 sm:p-7 flex flex-col justify-between"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Package size={20} />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Registrar Paquete Recibido
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Notifica al residente y genera el PIN de retiro seguro.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Casa / Unidad de destino *
            </label>
            <select
              required
              name="unitId"
              className="liquid-input w-full p-3 text-base md:text-sm font-medium text-slate-900 dark:text-white min-h-[44px]"
            >
              <option value="">Selecciona una casa</option>
              {units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.unitNumber}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Empresa de paquetería *
            </label>
            <input
              required
              name="courierCompany"
              className="liquid-input w-full p-3 text-base md:text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 min-h-[44px]"
              placeholder="Ej. DHL, Amazon, FedEx, Mercado Libre…"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Número de guía / referencia (opcional)
            </label>
            <input
              name="trackingReference"
              className="liquid-input w-full p-3 text-base md:text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 min-h-[44px]"
              placeholder="Ej. MX193820491"
            />
          </div>
        </div>

        <Button
          type="submit"
          disabled={registering}
          className="liquid-pill w-full min-h-[48px] bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs active:scale-[0.98] transition-all cursor-pointer mt-3"
        >
          {registering ? 'Registrando paquete…' : 'Registrar y Generar PIN'}
        </Button>
      </form>

      {/* 2. Lista y Despacho por PIN */}
      <section className="w-full liquid-glass rounded-[2.25rem] p-6 sm:p-7 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Despachar Encomiendas en Custodia
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pide el PIN de 4 dígitos al residente para entregar.
              </p>
            </div>
            <span className="liquid-pill inline-flex items-center bg-slate-900/5 dark:bg-white/10 px-3 py-1 text-xs font-bold text-slate-700 dark:text-slate-300">
              {pendingParcels.length} en espera
            </span>
          </div>

          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {pendingParcels.map((parcel) => (
              <form
                onSubmit={deliver}
                key={parcel.id}
                className="w-full liquid-glass-subtle rounded-2xl p-4 space-y-3"
              >
                <input type="hidden" name="parcelId" value={parcel.id} />
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {parcel.courierName} · {parcel.unitNumber}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      Guía: {parcel.trackingCode ?? 'Sin guía'}
                    </p>
                  </div>

                  <input
                    required
                    name="inputPin"
                    pattern="[0-9]{4,6}"
                    inputMode="numeric"
                    maxLength={6}
                    className="liquid-input w-24 p-2 text-center text-base font-bold tracking-widest text-slate-900 dark:text-white min-h-[44px]"
                    placeholder="PIN"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={deliveringId === parcel.id}
                  className="liquid-pill w-full min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs active:scale-[0.98] transition-all cursor-pointer"
                >
                  {deliveringId === parcel.id
                    ? 'Validando PIN…'
                    : 'Validar PIN y Entregar'}
                </Button>
              </form>
            ))}

            {pendingParcels.length === 0 && (
              <div className="py-12 text-center text-slate-400 dark:text-slate-500">
                <Package size={36} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                <p className="text-xs font-medium">No hay paquetes pendientes de entrega.</p>
              </div>
            )}
          </div>
        </div>

        {(message || error) && (
          <div
            aria-live="polite"
            className={`mt-4 rounded-2xl p-3.5 text-xs flex items-center gap-2 ${
              error
                ? 'border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-800 dark:text-rose-300'
                : 'border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
            }`}
          >
            {error ? (
              <AlertCircle size={16} className="shrink-0 text-rose-600 dark:text-rose-400" />
            ) : (
              <CheckCircle2 size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
            )}
            <span>{error || message}</span>
          </div>
        )}
      </section>
    </div>
  );
}
