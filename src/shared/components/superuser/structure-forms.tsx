'use client';

import { useState, useTransition } from 'react';
import { Building2, CheckCircle2, Layers, MapPin, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { createCluster, createDevelopment } from '@/modules/tenancy/actions';

type TenantOption = { id: string; tradeName: string };
type DevelopmentOption = { id: string; name: string; tenantId: string };

export function StructureForms({
  tenants,
  developments,
}: {
  tenants: TenantOption[];
  developments: DevelopmentOption[];
}) {
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();
  const [selectedTenant, setSelectedTenant] = useState(tenants[0]?.id ?? '');
  const [selectedDevelopment, setSelectedDevelopment] = useState(developments[0]?.id ?? '');

  const submitDevelopment = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      await createDevelopment({
        tenantId: String(form.get('tenantId') ?? ''),
        name: String(form.get('name') ?? ''),
        locationCity: String(form.get('locationCity') ?? ''),
        locationState: String(form.get('locationState') ?? ''),
      });
      setMessage('Desarrollo residencial creado correctamente.');
      window.location.reload();
    });
  };

  const submitCluster = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      await createCluster({
        developmentId: String(form.get('developmentId') ?? ''),
        name: String(form.get('name') ?? ''),
        initialFlags: {},
      });
      setMessage('Clúster / Privada creada correctamente.');
      window.location.reload();
    });
  };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {/* Formulario: Alta de Desarrollo */}
      <Card className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-sky-50 text-[#0284C7]">
            <Building2 size={20} />
          </span>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#0284C7]">
              Estructura Inmobiliaria
            </span>
            <h3 className="text-lg font-bold text-slate-900">Dar de Alta Desarrollo</h3>
          </div>
        </div>

        <form onSubmit={submitDevelopment} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Empresa Propietaria (Tenant)
            </label>
            <select
              required
              name="tenantId"
              value={selectedTenant}
              onChange={(e) => setSelectedTenant(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
            >
              <option value="">Selecciona la empresa...</option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tradeName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Nombre del Desarrollo
            </label>
            <input
              required
              name="name"
              placeholder="Ej. Bosques de las Lomas / Los Héroes Tecámac"
              className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Ciudad
              </label>
              <input
                required
                name="locationCity"
                placeholder="Ej. Tecámac"
                className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Estado
              </label>
              <input
                required
                name="locationState"
                placeholder="Ej. Estado de México"
                className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>
          </div>

          <Button
            disabled={pending}
            type="submit"
            className="h-11 w-full rounded-2xl bg-[#0284C7] font-semibold text-white shadow-sm hover:bg-[#0369A1]"
          >
            {pending ? 'Creando...' : 'Crear Desarrollo'}
          </Button>
        </form>
      </Card>

      {/* Formulario: Alta de Clúster / Privada */}
      <Card className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Layers size={20} />
          </span>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
              Operación Condominal
            </span>
            <h3 className="text-lg font-bold text-slate-900">Dar de Alta Clúster / Privada</h3>
          </div>
        </div>

        <form onSubmit={submitCluster} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Desarrollo Perteneciente
            </label>
            <select
              required
              name="developmentId"
              value={selectedDevelopment}
              onChange={(e) => setSelectedDevelopment(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
            >
              <option value="">Selecciona el desarrollo...</option>
              {developments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Nombre de la Privada o Manzana
            </label>
            <input
              required
              name="name"
              placeholder="Ej. Senderos Mz 18 Lt 1 / Privada Ceibas"
              className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <p className="text-xs text-slate-500 pt-1">
            Al dar de alta un clúster se aprovisionan automáticamente los módulos de accesos QR, amenidades y paquetería según la suscripción.
          </p>

          <Button
            disabled={pending}
            type="submit"
            className="h-11 w-full rounded-2xl bg-emerald-600 font-semibold text-white shadow-sm hover:bg-emerald-700"
          >
            {pending ? 'Aprovisionando...' : 'Crear y Habilitar Clúster'}
          </Button>
        </form>
      </Card>

      {message && (
        <div className="xl:col-span-2 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
          <CheckCircle2 size={18} className="text-emerald-600" />
          {message}
        </div>
      )}
    </div>
  );
}
