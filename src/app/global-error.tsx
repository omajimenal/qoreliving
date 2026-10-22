'use client';

import React, { useEffect } from 'react';
import { AlertCircle, RotateCcw, Home } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Global application error:', error);
  }, [error]);

  return (
    <html lang="es">
      <body className="min-h-screen bg-[#F8FAFC] text-slate-900 flex items-center justify-center p-6 antialiased font-sans">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200/80 shadow-lg p-8 text-center">
          <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-2xl border border-rose-200 flex items-center justify-center mx-auto mb-5">
            <AlertCircle className="w-7 h-7" />
          </div>

          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Algo no salió como esperábamos
          </h1>

          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Ocurrió una interrupción al cargar los recursos de la plataforma. Puedes reintentar o volver al inicio.
          </p>

          {error.digest && (
            <p className="mt-3 text-[11px] font-mono text-slate-400 bg-slate-100 py-1.5 px-3 rounded-lg inline-block">
              Código de evento: {error.digest}
            </p>
          )}

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="flex-1 min-h-[44px] py-2.5 px-4 bg-[#00875a] hover:bg-[#00734c] text-white text-sm font-semibold rounded-2xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reintentar</span>
            </button>

            <a
              href="/login"
              className="flex-1 min-h-[44px] py-2.5 px-4 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold rounded-2xl transition-colors flex items-center justify-center gap-2"
            >
              <Home className="w-4 h-4 text-slate-400" />
              <span>Ir al inicio</span>
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
