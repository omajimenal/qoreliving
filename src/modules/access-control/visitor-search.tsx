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
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
          />
          <input
            required
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="liquid-input w-full pl-10 pr-4 py-2.5 text-base md:text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 min-h-[44px]"
            placeholder="Buscar por nombre, placa o casa..."
          />
        </div>
        <Button
          type="submit"
          disabled={loading || !query.trim()}
          className="liquid-pill min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-6 shadow-xs active:scale-[0.98] transition-all cursor-pointer"
        >
          {loading ? 'Buscando...' : 'Buscar'}
        </Button>
      </form>

      {error && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3.5 text-xs text-rose-800 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle size={16} className="text-rose-600 dark:text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {searched && results.length === 0 && !loading && !error && (
        <p className="py-4 text-center text-xs text-slate-400 dark:text-slate-500">
          No se encontraron visitas activas que coincidan con &quot;{query}&quot;.
        </p>
      )}

      <div className="flex flex-col gap-2.5 w-full">
        {results.map(({ pass, unitNumber, residentName }) => {
          const isVehicle = pass.accessType === 'VEHICLE';

          return (
            <article
              key={`${pass.visitorName}-${pass.validUntil.toISOString()}`}
              className="w-full liquid-glass-subtle rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:border-slate-300 dark:hover:border-white/20 transition-colors"
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    isVehicle
                      ? 'bg-blue-500/10 text-blue-700 dark:text-blue-300'
                      : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {isVehicle ? <Car size={18} /> : <User size={18} />}
                </span>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {pass.visitorName}
                    </p>
                    <Badge
                      variant="outline"
                      className="border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/10 text-slate-700 dark:text-slate-300 text-[11px] font-bold"
                    >
                      {unitNumber}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {pass.vehiclePlates ? `Placas: ${pass.vehiclePlates}` : 'Peatonal'} · Residente: {residentName}
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                    Válido hasta: {pass.validUntil.toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}
                  </p>
                </div>
              </div>

              <div className="self-end sm:self-center">
                <span
                  className={`inline-flex items-center gap-1 liquid-pill px-3 py-1 text-[11px] font-bold ${
                    pass.status === 'ACTIVE'
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 dark:border-emerald-500/30'
                      : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20 dark:border-rose-500/30'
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
