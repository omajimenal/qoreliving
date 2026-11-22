'use client';

import { FormEvent, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronRight, Image as ImageIcon, Plus, Send, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { createSupportTicket, confirmTicketResolution } from './actions';
import { REPORT_CATEGORIES, type ReportCategoryId } from './report-categories';

const statusSteps = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;
const statusLabels: Record<string, string> = { OPEN: 'Abierto', IN_PROGRESS: 'En proceso', RESOLVED: 'Concluido', CLOSED: 'Cerrado' };
type TicketView = { id: string; category: 'DEVELOPER_WARRANTY' | 'COMMUNITY_MAINTENANCE'; officialWarrantyFolio: string | null; title: string; description: string; priority: string; status: string; technicianNotes: string | null; updatedAt: string; photoUrl: string | null };

export function ResidentTicketModalTrigger({ unitId, userId }: { unitId: string; userId: string }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 px-5 py-2.5 text-xs md:text-sm font-bold text-white dark:text-slate-900 shadow-md transition active:scale-[0.98] liquid-pill cursor-pointer"
        >
          <Plus size={16} />
          <span>Nuevo reporte</span>
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-[2.5rem] p-6 sm:p-8 sm:max-w-xl liquid-glass-elevated border border-white/85 dark:border-white/10 shadow-2xl backdrop-blur-3xl">
        <ResidentTicketForm
          unitId={unitId}
          userId={userId}
          isModal
          onSuccess={() => {
            window.setTimeout(() => setOpen(false), 1800);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

export function ResidentTicketForm({
  unitId,
  userId,
  isModal = false,
  onSuccess,
}: {
  unitId: string;
  userId: string;
  isModal?: boolean;
  onSuccess?: () => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [reportCategory, setReportCategory] = useState<ReportCategoryId>(REPORT_CATEGORIES[0].id);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [folio, setFolio] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function handlePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      setPreviewUrl(null);
      return;
    }
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      setError('Adjunta una imagen en formato JPG, PNG o WEBP de máximo 5 MB.');
      event.target.value = '';
      return;
    }
    setError('');
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function resetForm() {
    setTitle('');
    setDescription('');
    setPriority('MEDIUM');
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    formRef.current?.reset();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    setFolio(null);

    try {
      let finalPhotoUrl = '';

      // Si hay archivo seleccionado, se sube primero a Supabase Storage mediante /api/upload
      if (selectedFile) {
        const uploadData = new FormData();
        uploadData.append('file', selectedFile);
        uploadData.append('folder', 'tickets');

        const uploadRes = await fetch('/api/upload', {
          method: 'POST',
          body: uploadData,
        });

        if (!uploadRes.ok) {
          const errJson = await uploadRes.json().catch(() => ({}));
          throw new Error(errJson.error || 'No fue posible subir la fotografía a almacenamiento.');
        }

        const { url } = await uploadRes.json();
        finalPhotoUrl = url;
      }

      const result = await createSupportTicket({
        unitId,
        createdBy: userId,
        // Los reportes de residentes siempre se registran como mantenimiento de la comunidad.
        category: 'COMMUNITY_MAINTENANCE',
        reportCategory,
        title: title.trim(),
        description: description.trim(),
        priority,
        photoUrl: finalPhotoUrl || undefined,
      });

      if (!result.ok) {
        setMessage('');
        setFolio(null);
        setError(result.message);
      } else {
        // Éxito: limpiar errores previos, resetear formulario y desplegar banner de éxito
        setError('');
        setMessage(result.message);
        if (result.folio) setFolio(result.folio);
        resetForm();
        if (onSuccess) onSuccess();

        // Recarga o refresco defensivo tras 2 segundos para actualizar el padrón de reportes
        window.setTimeout(() => {
          window.location.reload();
        }, 2000);
      }
    } catch (nextError) {
      setMessage('');
      setFolio(null);
      setError(nextError instanceof Error ? nextError.message : 'No fue posible crear el reporte.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      ref={formRef}
      id="new"
      onSubmit={submit}
      className={`space-y-5 rounded-[2.5rem] text-slate-900 dark:text-slate-100 ${
        isModal
          ? 'p-1'
          : 'liquid-glass-elevated border border-white/85 dark:border-white/10 p-6 sm:p-8 shadow-xl'
      }`}
    >
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Nuevo reporte
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Envía una solicitud a la administración de tu privada y da seguimiento con tu folio.
        </p>
      </div>

      {/* Banner de éxito */}
      {message && (
        <div className="rounded-2xl border border-emerald-400/30 dark:border-emerald-500/40 bg-emerald-50/90 dark:bg-emerald-950/40 p-4 text-emerald-900 dark:text-emerald-200 animate-in fade-in liquid-glass-subtle">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-[#00875a] dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">{message}</p>
              {folio && (
                <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300 font-mono font-semibold">
                  Folio asignado: <span className="bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 rounded-full">{folio}</span>
                </p>
              )}
              <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                Tu reporte ha sido registrado en el sistema. Actualizando la lista en un momento…
              </p>
              <div className="mt-3">
                <a
                  href="/residente/incidencias"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#00875a] hover:bg-[#00734c] px-4 py-1.5 text-xs font-bold text-white shadow-xs transition liquid-pill"
                >
                  <span>Ver en mis reportes</span>
                  <ChevronRight size={14} />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Banner de error defensivo */}
      {error && !message && (
        <div className="rounded-2xl border border-rose-300/70 dark:border-rose-800 bg-rose-50/90 dark:bg-rose-950/40 p-4 text-rose-800 dark:text-rose-300 flex items-start gap-3 animate-in fade-in liquid-glass-subtle">
          <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold">{error}</p>
          </div>
        </div>
      )}

      <fieldset>
        <legend className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
          Categoría del reporte
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {REPORT_CATEGORIES.map((option) => {
            const selected = reportCategory === option.id;
            return (
              <label
                key={option.id}
                className={`cursor-pointer min-h-[46px] rounded-2xl border p-4 transition-all liquid-pill ${
                  selected
                    ? 'border-emerald-500/40 bg-emerald-50/90 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-500/50 shadow-xs'
                    : 'border-slate-200/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="report_category"
                    value={option.id}
                    checked={selected}
                    onChange={() => setReportCategory(option.id)}
                    className="text-[#00875a] focus:ring-[#00875a]"
                  />
                  <span className="text-sm font-bold text-slate-900 dark:text-white">{option.label}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 pl-5">{option.hint}</p>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
          Asunto *
        </label>
        <input
          required
          name="title"
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-2xl liquid-input p-3.5 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none min-h-[46px]"
          placeholder="Resume tu reporte (ej. Luminaria fundida en andador)"
        />
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
          Descripción detallada *
        </label>
        <textarea
          required
          name="description"
          minLength={10}
          maxLength={10000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-2xl liquid-input p-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none min-h-32"
          placeholder="Indica ubicación exacta, cuándo comenzó a ocurrir y cualquier detalle relevante para la administración."
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Prioridad
          </label>
          <select
            name="priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as 'LOW' | 'MEDIUM' | 'HIGH')}
            className="w-full rounded-2xl liquid-input p-3 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none min-h-[46px]"
          >
            <option value="LOW">Baja · No urgente</option>
            <option value="MEDIUM">Media · Estándar</option>
            <option value="HIGH">Alta · Requiere atención prioritaria</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Evidencia fotográfica
          </label>
          <input
            ref={fileInputRef}
            accept="image/*"
            capture="environment"
            onChange={handlePhoto}
            className="w-full rounded-2xl liquid-input p-2 text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-500/15 dark:file:bg-emerald-500/25 file:text-emerald-800 dark:file:text-emerald-300 hover:file:bg-emerald-500/25 min-h-[46px]"
            type="file"
          />
        </div>
      </div>

      {previewUrl && (
        <div className="rounded-2xl border border-white/60 dark:border-white/10 bg-white/50 dark:bg-slate-800/50 backdrop-blur-md p-3">
          <p className="mb-2 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <ImageIcon size={14} className="text-[#00875a] dark:text-emerald-400" />
            Vista previa seleccionada (se subirá a almacenamiento seguro):
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Vista previa del desperfecto" className="max-h-48 rounded-xl object-contain border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs" />
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full min-h-[48px] rounded-full bg-slate-900 dark:bg-white px-6 py-3 font-bold text-white dark:text-slate-900 shadow-md hover:bg-slate-800 dark:hover:bg-slate-100 disabled:opacity-50 transition active:scale-[0.98] flex items-center justify-center gap-2 text-sm liquid-pill"
      >
        <Send size={16} />
        <span>{busy ? 'Subiendo evidencia y creando reporte…' : 'Crear reporte'}</span>
      </button>
    </form>
  );
}

export function ResidentTicketList({ tickets, residentId }: { tickets: TicketView[]; residentId: string }) {
  const [selected, setSelected] = useState<TicketView | null>(null);
  return (
    <section className="space-y-4">
      {tickets.map((ticket) => {
        const currentIndex = Math.max(statusSteps.indexOf(ticket.status as typeof statusSteps[number]), 0);
        return (
          <article
            className="rounded-[2rem] liquid-glass p-5 sm:p-6 border border-white/80 dark:border-white/10 shadow-sm transition-all hover:scale-[1.005] hover:shadow-md"
            key={ticket.id}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#00875a] dark:text-emerald-400">
                  {ticket.officialWarrantyFolio || 'Reporte de Mantenimiento'}
                </p>
                <h3 className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">{ticket.title}</h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Atención y Reportes · Prioridad <strong className="text-slate-700 dark:text-slate-300">{ticket.priority}</strong>
                </p>
              </div>
              <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 text-xs font-bold text-emerald-800 dark:text-emerald-300 liquid-pill">
                {statusLabels[ticket.status] ?? ticket.status}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-4 gap-2">
              {statusSteps.map((step, index) => (
                <div key={step}>
                  <div
                    className={`h-2 rounded-full transition-colors ${
                      index <= currentIndex ? 'bg-[#00875a]' : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                  <p className="mt-1.5 text-center text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    {statusLabels[step]}
                  </p>
                </div>
              ))}
            </div>

            {ticket.technicianNotes && (
              <pre className="mt-4 whitespace-pre-wrap rounded-2xl liquid-glass-subtle p-3.5 text-xs text-slate-700 dark:text-slate-300 border border-white/60 dark:border-white/10 font-sans">
                {ticket.technicianNotes}
              </pre>
            )}

            {ticket.status === 'RESOLVED' && (
              <button
                type="button"
                onClick={() => setSelected(ticket)}
                className="mt-4 rounded-full bg-[#00875a] hover:bg-[#00734c] px-5 py-2 text-xs font-bold text-white shadow-sm liquid-pill active:scale-95 transition-all"
              >
                Confirmar reparación
              </button>
            )}

            <p className="mt-3.5 text-[11px] text-slate-400 dark:text-slate-500 font-medium">
              Actualizado: {new Date(ticket.updatedAt).toLocaleString('es-MX')}
            </p>
          </article>
        );
      })}

      {tickets.length === 0 && (
        <div className="rounded-[2.5rem] border border-dashed border-slate-300/80 dark:border-slate-700 liquid-glass p-8 text-center shadow-xs">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-200">Aún no tienes reportes</p>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">Tus solicitudes de mantenimiento e incidencias aparecerán en este historial.</p>
        </div>
      )}

      {selected && <ResolutionDialog ticket={selected} residentId={residentId} onClose={() => setSelected(null)} />}
    </section>
  );
}

function ResolutionDialog({ ticket, residentId, onClose }: { ticket: TicketView; residentId: string; onClose: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const result = await confirmTicketResolution({
      ticketId: ticket.id,
      residentId,
      rating: Number(form.get('rating')),
      feedback: String(form.get('feedback') ?? ''),
    });
    if (!result.ok) setError(result.message);
    else window.location.reload();
    setBusy(false);
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-md animate-in fade-in">
      <form
        onSubmit={submit}
        className="w-full max-w-md space-y-4 rounded-[2.5rem] liquid-glass-elevated border border-white/85 dark:border-white/10 p-6 sm:p-7 shadow-2xl backdrop-blur-3xl text-slate-900 dark:text-slate-100"
      >
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">Confirmar reparación</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">Valora el trabajo realizado por la cuadrilla de mantenimiento.</p>

        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Calificación
          <select
            name="rating"
            defaultValue="5"
            className="mt-1 w-full rounded-2xl liquid-input p-3 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none min-h-[46px]"
          >
            <option value="5">5 · Excelente</option>
            <option value="4">4 · Buena</option>
            <option value="3">3 · Regular</option>
            <option value="2">2 · Deficiente</option>
            <option value="1">1 · No solucionado</option>
          </select>
        </label>

        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Comentarios
          <textarea
            name="feedback"
            className="mt-1 min-h-24 w-full rounded-2xl liquid-input p-3 text-sm text-slate-900 dark:text-white focus:outline-none"
            maxLength={2000}
            placeholder="Comentarios adicionales sobre la atención brindada..."
          />
        </label>

        {error && <p className="text-xs font-bold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-2.5 rounded-xl border border-rose-200 dark:border-rose-800">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 px-5 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 liquid-pill hover:bg-white dark:hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            disabled={busy}
            className="rounded-full bg-[#00875a] hover:bg-[#00734c] px-6 py-2.5 text-xs font-bold text-white shadow-md liquid-pill disabled:opacity-50"
          >
            {busy ? 'Guardando…' : 'Confirmar y cerrar'}
          </button>
        </div>
      </form>
    </div>
  );
}
