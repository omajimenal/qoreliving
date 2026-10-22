'use client';

import { FormEvent, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronRight, Image as ImageIcon, Send } from 'lucide-react';
import { createSupportTicket, confirmTicketResolution } from './actions';

const statusSteps = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;
const statusLabels: Record<string, string> = { OPEN: 'Abierto', IN_PROGRESS: 'En proceso', RESOLVED: 'Concluido', CLOSED: 'Cerrado' };
type TicketView = { id: string; category: 'DEVELOPER_WARRANTY' | 'COMMUNITY_MAINTENANCE'; officialWarrantyFolio: string | null; title: string; description: string; priority: string; status: string; technicianNotes: string | null; updatedAt: string; photoUrl: string | null };

export function ResidentTicketForm({ unitId, userId }: { unitId: string; userId: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [category, setCategory] = useState<'DEVELOPER_WARRANTY' | 'COMMUNITY_MAINTENANCE'>('COMMUNITY_MAINTENANCE');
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
        category,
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
      className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm text-slate-900"
    >
      <div>
        <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
          Levantar reporte o servicio
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Genera una solicitud oficial para atención de garantía de vivienda o mantenimiento.
        </p>
      </div>

      {/* Banner de éxito */}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-4 text-emerald-900 animate-in fade-in">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-bold text-emerald-800">{message}</p>
              {folio && (
                <p className="mt-1 text-xs text-emerald-700 font-mono font-semibold">
                  Folio asignado: <span className="bg-emerald-100 px-2 py-0.5 rounded-md">{folio}</span>
                </p>
              )}
              <p className="mt-1 text-[11px] text-emerald-600">
                Tu reporte ha sido registrado en el sistema. Actualizando la lista en un momento…
              </p>
              <div className="mt-3">
                <a
                  href="/residente/incidencias"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition"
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
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-800 flex items-start gap-3 animate-in fade-in">
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold">{error}</p>
          </div>
        </div>
      )}

      <fieldset>
        <legend className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
          Tipo de reporte
        </legend>
        <div className="grid gap-3 md:grid-cols-2">
          <label
            className={`cursor-pointer rounded-xl border p-4 transition-all ${
              category === 'DEVELOPER_WARRANTY'
                ? 'border-amber-500 bg-amber-50/70 shadow-xs'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-2">
              <input
                type="radio"
                name="category_radio"
                checked={category === 'DEVELOPER_WARRANTY'}
                onChange={() => setCategory('DEVELOPER_WARRANTY')}
                className="text-amber-600 focus:ring-amber-500"
              />
              <span className="text-sm font-bold text-slate-900">Garantía de Vivienda SADASI</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 pl-5">
              Vicios ocultos, filtraciones, cuarteaduras o fallas eléctricas de origen.
            </p>
          </label>
          <label
            className={`cursor-pointer rounded-xl border p-4 transition-all ${
              category === 'COMMUNITY_MAINTENANCE'
                ? 'border-blue-500 bg-blue-50/70 shadow-xs'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-2">
              <input
                type="radio"
                name="category_radio"
                checked={category === 'COMMUNITY_MAINTENANCE'}
                onChange={() => setCategory('COMMUNITY_MAINTENANCE')}
                className="text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm font-bold text-slate-900">Mantenimiento de Privada</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 pl-5">
              Áreas comunes, coladeras, alumbrado, portón o áreas verdes.
            </p>
          </label>
        </div>
      </fieldset>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
          Título del problema *
        </label>
        <input
          required
          name="title"
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 min-h-[44px]"
          placeholder="Describe brevemente el problema (ej. Filtración en recámara principal)"
        />
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
          Descripción detallada *
        </label>
        <textarea
          required
          name="description"
          minLength={10}
          maxLength={10000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 min-h-32"
          placeholder="Indica ubicación exacta, cuándo comenzó a ocurrir y cualquier detalle relevante para la cuadrilla técnica."
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
            Prioridad
          </label>
          <select
            name="priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as 'LOW' | 'MEDIUM' | 'HIGH')}
            className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 min-h-[44px]"
          >
            <option value="LOW">Baja · No urgente</option>
            <option value="MEDIUM">Media · Estándar</option>
            <option value="HIGH">Alta · Requiere atención prioritaria</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
            Fotografía del desperfecto
          </label>
          <input
            ref={fileInputRef}
            accept="image/*"
            onChange={handlePhoto}
            className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 min-h-[44px]"
            type="file"
          />
        </div>
      </div>

      {previewUrl && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="mb-2 text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <ImageIcon size={14} className="text-blue-600" />
            Vista previa seleccionada (se subirá a almacenamiento seguro):
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Vista previa del desperfecto" className="max-h-48 rounded-lg object-contain border border-slate-200 bg-white" />
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full min-h-[48px] rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition active:scale-[0.99] flex items-center justify-center gap-2 text-sm"
      >
        <Send size={16} />
        <span>{busy ? 'Subiendo evidencia y creando reporte…' : 'Crear reporte'}</span>
      </button>
    </form>
  );
}

export function ResidentTicketList({ tickets, residentId }: { tickets: TicketView[]; residentId: string }) {
  const [selected, setSelected] = useState<TicketView | null>(null);
  return <section className="space-y-4">{tickets.map((ticket) => { const currentIndex = Math.max(statusSteps.indexOf(ticket.status as typeof statusSteps[number]), 0); return <article className="rounded-2xl border border-slate-700 bg-slate-900 p-5" key={ticket.id}><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-[0.2em] text-sky-400">{ticket.officialWarrantyFolio}</p><h3 className="mt-1 text-lg font-semibold">{ticket.title}</h3><p className="mt-1 text-sm text-slate-400">{ticket.category === 'DEVELOPER_WARRANTY' ? 'Garantía SADASI' : 'Mantenimiento de Privada'} · Prioridad {ticket.priority}</p></div><span className="rounded-full bg-sky-400/15 px-3 py-1 text-xs text-sky-300">{statusLabels[ticket.status] ?? ticket.status}</span></div><div className="mt-5 grid grid-cols-4 gap-2">{statusSteps.map((step, index) => <div key={step}><div className={`h-2 rounded-full ${index <= currentIndex ? 'bg-emerald-400' : 'bg-slate-700'}`} /><p className="mt-2 text-center text-[10px] text-slate-400">{statusLabels[step]}</p></div>)}</div>{ticket.technicianNotes && <pre className="mt-4 whitespace-pre-wrap rounded-lg bg-slate-800 p-3 text-xs text-slate-300">{ticket.technicianNotes}</pre>}{ticket.status === 'RESOLVED' && <button type="button" onClick={() => setSelected(ticket)} className="mt-4 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950">Confirmar reparación</button>}<p className="mt-3 text-xs text-slate-500">Actualizado: {new Date(ticket.updatedAt).toLocaleString('es-MX')}</p></article>; })}{tickets.length === 0 && <p className="rounded-xl border border-dashed border-slate-700 p-6 text-slate-400">Aún no tienes reportes.</p>}{selected && <ResolutionDialog ticket={selected} residentId={residentId} onClose={() => setSelected(null)} />}</section>;
}

function ResolutionDialog({ ticket, residentId, onClose }: { ticket: TicketView; residentId: string; onClose: () => void }) {
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setBusy(true); const form = new FormData(event.currentTarget); const result = await confirmTicketResolution({ ticketId: ticket.id, residentId, rating: Number(form.get('rating')), feedback: String(form.get('feedback') ?? '') }); if (!result.ok) setError(result.message); else window.location.reload(); setBusy(false); }
  return <div className="fixed inset-0 z-30 grid place-items-center bg-black/70 p-6"><form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-2xl border border-slate-600 bg-slate-900 p-6"><h2 className="text-xl font-semibold">Confirmar reparación</h2><label className="block text-sm text-slate-300">Calificación<select name="rating" defaultValue="5" className="mt-1 w-full rounded-lg bg-slate-800 p-3"><option value="5">5 · Excelente</option><option value="4">4 · Buena</option><option value="3">3 · Regular</option><option value="2">2 · Deficiente</option><option value="1">1 · No solucionado</option></select></label><label className="block text-sm text-slate-300">Comentarios<textarea name="feedback" className="mt-1 min-h-24 w-full rounded-lg bg-slate-800 p-3" maxLength={2000} /></label>{error && <p className="text-sm text-rose-300">{error}</p>}<div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-lg border border-slate-600 px-4 py-2">Cancelar</button><button disabled={busy} className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-slate-950">Confirmar y cerrar</button></div></form></div>;
}
