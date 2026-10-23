'use client';

import { FormEvent, useState } from 'react';
import { Car, Search, User, CheckCircle2, AlertCircle } from 'lucide-react';
import { searchVisitorPasses } from './qr';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export function VisitorSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<
    Array<{
      pass: {
        visitorName: string;
        vehiclePlates: string | null;
        accessType: 'PEDESTRIAN' | 'VEHICLE';
        validUntil: Date;
        status: 'ACTIVE' | 'REVOKED' | 'EXPIRED';
      };
      unitNumber: string;
      residentName: string;
    }>
  >([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!query.trim()) return;
    setError('');
    setLoading(true);
    setSearched(true);
    try {
      setResults(await searchVisitorPasses(query));
    } catch (nextError) {
      setError(
        nextError instanceof Error
          ? nextError.message
          : 'No fue posible realizar la búsqueda.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full space-y-4">
      <form onSubmit={submit} className="flex flex-col sm:flex-row gap-2.5 w-full">
        <div className="relative flex-1">
          <Search
            size={17}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            required
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2.5 text-base md:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 min-h-[44px] transition-all"
            placeholder="Buscar por nombre, placa o casa..."
          />
        </div>
        <Button
          type="submit"
          disabled={loading || !query.trim()}
          className="min-h-[44px] rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-6 shadow-xs active:scale-[0.98] transition-all"
        >
          {loading ? 'Buscando...' : 'Buscar'}
        </Button>
      </form>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle size={16} className="text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {searched && results.length === 0 && !loading && !error && (
        <p className="py-4 text-center text-xs text-slate-400">
          No se encontraron visitas activas que coincidan con &quot;{query}&quot;.
        </p>
      )}

      <div className="flex flex-col gap-2.5 w-full">
        {results.map(({ pass, unitNumber, residentName }) => {
          const isVehicle = pass.accessType === 'VEHICLE';

          return (
            <article
              key={`${pass.visitorName}-${pass.validUntil.toISOString()}`}
              className="w-full rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:border-slate-300 transition-colors"
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    isVehicle
                      ? 'bg-blue-50 text-blue-700'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {isVehicle ? <Car size={18} /> : <User size={18} />}
                </span>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-extrabold text-slate-900">
                      {pass.visitorName}
                    </p>
                    <Badge
                      variant="outline"
                      className="border-slate-200 bg-slate-50 text-slate-700 text-[11px] font-bold"
                    >
                      {unitNumber}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {pass.vehiclePlates ? `Placas: ${pass.vehiclePlates}` : 'Peatonal'} · Residente: {residentName}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Válido hasta: {pass.validUntil.toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}
                  </p>
                </div>
              </div>

              <div className="self-end sm:self-center">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    pass.status === 'ACTIVE'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  <CheckCircle2 size={13} />
                  <span>{pass.status === 'ACTIVE' ? 'Activo' : pass.status}</span>
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
