'use client';

import { FormEvent, useState } from 'react';
import { createSupportTicket, confirmTicketResolution } from './actions';

const statusSteps = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;
const statusLabels: Record<string, string> = { OPEN: 'Abierto', IN_PROGRESS: 'En proceso', RESOLVED: 'Concluido', CLOSED: 'Cerrado' };
type TicketView = { id: string; category: 'DEVELOPER_WARRANTY' | 'COMMUNITY_MAINTENANCE'; officialWarrantyFolio: string | null; title: string; description: string; priority: string; status: string; technicianNotes: string | null; updatedAt: string; photoUrl: string | null };

export function ResidentTicketForm({ unitId, userId }: { unitId: string; userId: string }) {
  const [category, setCategory] = useState<'DEVELOPER_WARRANTY' | 'COMMUNITY_MAINTENANCE'>('COMMUNITY_MAINTENANCE');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [message, setMessage] = useState('');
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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    const form = new FormData(event.currentTarget);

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
        title: String(form.get('title')),
        description: String(form.get('description')),
        priority: String(form.get('priority')) as 'LOW' | 'MEDIUM' | 'HIGH',
        photoUrl: finalPhotoUrl || undefined,
      });

      if (!result.ok) {
        setError(result.message);
      } else {
        setMessage(result.message);
        event.currentTarget.reset();
        setSelectedFile(null);
        setPreviewUrl(null);
        window.setTimeout(() => window.location.reload(), 700);
      }
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : 'No fue posible crear el reporte.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form id="new" onSubmit={submit} className="space-y-5 rounded-2xl border border-sky-500/30 bg-slate-900 p-6">
      <h2 className="text-xl font-semibold">Levantar reporte o servicio</h2>
      <fieldset>
        <legend className="text-sm font-medium text-slate-300">Tipo de reporte</legend>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <label className={`cursor-pointer rounded-xl border p-4 ${category === 'DEVELOPER_WARRANTY' ? 'border-amber-400 bg-amber-400/10' : 'border-slate-700'}`}>
            <input className="mr-2" type="radio" checked={category === 'DEVELOPER_WARRANTY'} onChange={() => setCategory('DEVELOPER_WARRANTY')} />
            Garantía de Vivienda SADASI
            <p className="mt-1 text-xs text-slate-400">Vicios ocultos, filtraciones, cuarteaduras o fallas eléctricas de origen.</p>
          </label>
          <label className={`cursor-pointer rounded-xl border p-4 ${category === 'COMMUNITY_MAINTENANCE' ? 'border-sky-400 bg-sky-400/10' : 'border-slate-700'}`}>
            <input className="mr-2" type="radio" checked={category === 'COMMUNITY_MAINTENANCE'} onChange={() => setCategory('COMMUNITY_MAINTENANCE')} />
            Mantenimiento de Privada
            <p className="mt-1 text-xs text-slate-400">Áreas comunes, coladeras, alumbrado, portón o áreas verdes.</p>
          </label>
        </div>
      </fieldset>
      <label className="block text-sm text-slate-300">
        Título
        <input required name="title" maxLength={200} className="mt-1 w-full rounded-lg bg-slate-800 p-3" placeholder="Describe brevemente el problema" />
      </label>
      <label className="block text-sm text-slate-300">
        Descripción detallada
        <textarea required name="description" minLength={10} maxLength={10000} className="mt-1 min-h-32 w-full rounded-lg bg-slate-800 p-3" placeholder="Indica ubicación, fecha y detalles relevantes." />
      </label>
      <label className="block text-sm text-slate-300">
        Prioridad
        <select name="priority" defaultValue="MEDIUM" className="mt-1 w-full rounded-lg bg-slate-800 p-3">
          <option value="LOW">Baja</option>
          <option value="MEDIUM">Media</option>
          <option value="HIGH">Alta</option>
        </select>
      </label>
      <label className="block text-sm text-slate-300">
        Fotografía del desperfecto
        <input accept="image/*" onChange={handlePhoto} className="mt-1 block w-full rounded-lg bg-slate-800 p-3 text-sm" type="file" />
      </label>
      {previewUrl && (
        <div className="mt-2 rounded-xl border border-slate-700 bg-slate-800/60 p-3">
          <p className="mb-2 text-xs text-slate-400">Vista previa seleccionada (se subirá a almacenamiento seguro):</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Vista previa del desperfecto" className="max-h-48 rounded-lg object-contain" />
        </div>
      )}
      {message && <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-300">{message}</p>}
      {error && <p className="rounded-lg bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
      <button disabled={busy} className="w-full rounded-lg bg-sky-500 px-4 py-3 font-semibold text-slate-950 disabled:opacity-50">
        {busy ? 'Subiendo asset y creando reporte…' : 'Crear reporte'}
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
