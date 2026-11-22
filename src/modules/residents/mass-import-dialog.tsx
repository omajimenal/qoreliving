'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type ImportResult = {
  totalProcesados: number;
  creados: number;
  actualizados: number;
  errores: string[];
};

export function MassImportDialog() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const resetState = () => {
    setFile(null);
    setIsDragging(false);
    setIsUploading(false);
    setErrorMsg(null);
    setResult(null);
  };

  const handleOpenChange = (open: boolean) => {
    if (!open && isUploading) return;
    setIsOpen(open);
    if (!open) {
      resetState();
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const selected = e.dataTransfer.files[0];
      validateAndSetFile(selected);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (f: File) => {
    setErrorMsg(null);
    const validExtensions = ['.xlsx', '.xls', '.csv'];
    const fileName = f.name.toLowerCase();
    const isValid = validExtensions.some((ext) => fileName.endsWith(ext));

    if (!isValid) {
      setErrorMsg('Formato no soportado. Por favor sube un archivo Excel (.xlsx) o .csv.');
      return;
    }

    if (f.size > 10 * 1024 * 1024) {
      setErrorMsg('El archivo excede el tamaño máximo permitido de 10 MB.');
      return;
    }

    setFile(f);
  };

  const handleUpload = async () => {
    if (!file) return;

    setIsUploading(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/admin/unidades/importar', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Ocurrió un error al procesar el archivo.');
      }

      setResult(data);
      router.refresh();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error de conexión al importar padrón.');
    } finally {
      setIsUploading(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="min-h-[44px] gap-2 rounded-2xl border-blue-200/80 dark:border-blue-500/30 bg-blue-50/50 dark:bg-blue-500/15 px-4 font-semibold text-blue-700 dark:text-blue-300 shadow-sm transition hover:bg-blue-100 dark:hover:bg-blue-500/25 hover:text-blue-800 dark:hover:text-white"
        >
          <UploadCloud className="h-4 w-4" />
          <span>Carga Masiva</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 p-6 shadow-xl sm:max-w-xl">
        <DialogHeader className="gap-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            <FileSpreadsheet className="h-4 w-4" />
            <span>Gestión de Padrón Residencial</span>
          </div>
          <DialogTitle className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Importación Masiva de Viviendas y Residentes
          </DialogTitle>
          <DialogDescription className="text-sm text-slate-500 dark:text-slate-400">
            Carga el padrón de casas, propietarios, números de contacto y saldos de regularización desde Excel o CSV.
          </DialogDescription>
        </DialogHeader>

        {/* CONTENIDO PRINCIPAL */}
        <div className="mt-2 space-y-4">
          {/* BANNER DESCARGA DE PLANTILLA */}
          <div className="flex items-center justify-between rounded-2xl border border-blue-100 dark:border-blue-500/30 bg-blue-50/60 dark:bg-blue-950/40 p-3.5 text-sm text-blue-900 dark:text-blue-200">
            <div className="flex items-center gap-2.5">
              <div className="grid h-8 w-8 place-items-center rounded-xl bg-blue-600 text-white">
                <FileSpreadsheet className="h-4 w-4" />
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">¿No tienes la plantilla oficial?</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Descárgala con cabeceras y ejemplos prellenados.</p>
              </div>
            </div>
            <a
              href="/api/admin/unidades/plantilla"
              download="plantilla_padron_qoreliving.csv"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-blue-700 dark:text-blue-300 shadow-xs ring-1 ring-blue-200 dark:ring-blue-700 transition hover:bg-blue-50 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Plantilla CSV</span>
            </a>
          </div>

          {/* VISTA DE RESULTADO FINAL */}
          {result ? (
            <div className="space-y-4 py-2">
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/40 p-4 text-emerald-950 dark:text-emerald-200">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <h4 className="font-bold text-emerald-900 dark:text-emerald-200">
                      ¡Importación Atómica Exitosa!
                    </h4>
                    <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-300">
                      El padrón ha sido sincronizado en PostgreSQL y conciliado en tiempo real.
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-white/80 dark:bg-slate-800/80 p-2.5 shadow-2xs">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Procesadas</p>
                    <p className="text-lg font-black text-slate-900 dark:text-white">{result.totalProcesados}</p>
                  </div>
                  <div className="rounded-xl bg-white/80 dark:bg-slate-800/80 p-2.5 shadow-2xs">
                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Nuevas</p>
                    <p className="text-lg font-black text-emerald-700 dark:text-emerald-400">+{result.creados}</p>
                  </div>
                  <div className="rounded-xl bg-white/80 dark:bg-slate-800/80 p-2.5 shadow-2xs">
                    <p className="text-xs font-medium text-blue-700 dark:text-blue-400">Actualizadas</p>
                    <p className="text-lg font-black text-blue-700 dark:text-blue-400">{result.actualizados}</p>
                  </div>
                </div>
              </div>

              {/* ERRORES O AVISOS SI EXISTIERON */}
              {result.errores && result.errores.length > 0 && (
                <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-950/40 p-3.5 text-xs text-amber-900 dark:text-amber-200">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
                    <AlertCircle className="h-4 w-4" />
                    <span>Avisos durante la carga ({result.errores.length})</span>
                  </div>
                  <ul className="mt-2 max-h-28 list-disc space-y-1 overflow-y-auto pl-4 text-amber-700 dark:text-amber-300">
                    {result.errores.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* DROPZONE */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  'group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-all',
                  isDragging
                    ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/40 ring-4 ring-blue-50 dark:ring-blue-900/30'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/40 hover:border-blue-300 dark:hover:border-blue-500 hover:bg-slate-50/80 dark:hover:bg-slate-800/70'
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-100/70 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 transition group-hover:scale-105">
                  <UploadCloud className="h-6 w-6" />
                </div>

                <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Arrastra tu archivo aquí o <span className="text-blue-600 dark:text-blue-400 underline">haz clic para examinar</span>
                </p>
                <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                  Formatos soportados: Excel (.xlsx, .xls) o CSV (.csv) hasta 10 MB
                </p>
              </div>

              {/* ARCHIVO SELECCIONADO */}
              {file && (
                <div className="flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 shadow-2xs">
                  <div className="flex items-center gap-3">
                    <div className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="text-left">
                      <p className="max-w-[260px] truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {file.name}
                      </p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">{formatFileSize(file.size)}</p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFile(null);
                    }}
                    className="h-8 w-8 rounded-full text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-300"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              )}

              {/* MENSAJE DE ERROR */}
              {errorMsg && (
                <div className="flex items-center gap-2 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter className="mt-2 sm:justify-between">
          {result ? (
            <Button
              type="button"
              onClick={() => handleOpenChange(false)}
              className="w-full min-h-[44px] rounded-2xl bg-emerald-600 font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              Completado · Ver Padrón
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="ghost"
                onClick={() => handleOpenChange(false)}
                disabled={isUploading}
                className="min-h-[44px] rounded-2xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={handleUpload}
                disabled={!file || isUploading}
                className="min-h-[44px] gap-2 rounded-2xl bg-blue-600 px-6 font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Procesando...</span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-4 w-4" />
                    <span>Iniciar Importación</span>
                  </>
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
