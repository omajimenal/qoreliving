'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarPlus, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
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
import { createAdminBooking } from './actions';

type AmenityOption = {
  id: string;
  name: string;
  category: string;
  capacity?: string | null;
  requiresApproval?: boolean | null;
};

type UnitOption = {
  unitId: string;
  unitNumber: string;
  residentName?: string | null;
};

interface AdminBookingModalProps {
  amenities: AmenityOption[];
  units: UnitOption[];
}

export function AdminBookingModal({ amenities, units }: AdminBookingModalProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [selectedAmenityId, setSelectedAmenityId] = useState(amenities[0]?.id || '');
  const [selectedUnitId, setSelectedUnitId] = useState(units[0]?.unitId || '');
  const [bookingDate, setBookingDate] = useState(() => {
    // Hoy en formato YYYY-MM-DD
    const today = new Date();
    return today.toISOString().slice(0, 10);
  });
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('16:00');
  const [isApprovedImmediate, setIsApprovedImmediate] = useState(true);
  const [notes, setNotes] = useState('');

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);

    const formData = new FormData();
    formData.set('amenityId', selectedAmenityId);
    formData.set('unitId', selectedUnitId);
    formData.set('bookingDate', bookingDate);
    formData.set('startTime', startTime);
    formData.set('endTime', endTime);
    formData.set('notes', notes);
    formData.set('isApprovedImmediate', isApprovedImmediate ? 'true' : 'false');

    startTransition(async () => {
      const res = await createAdminBooking(formData);
      if (res.ok) {
        setFeedback({ type: 'success', message: res.message });
        setTimeout(() => {
          setIsOpen(false);
          setFeedback(null);
          setNotes('');
          router.refresh();
        }, 1200);
      } else {
        setFeedback({ type: 'error', message: res.message });
      }
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          className="min-h-[44px] gap-2 rounded-2xl bg-blue-700 px-4 text-xs font-semibold text-white shadow-sm hover:bg-blue-800 transition"
        >
          <CalendarPlus className="h-4 w-4" />
          <span>Nueva Reservación</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-lg rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl font-extrabold text-slate-900">
            Registrar Reservación Directa
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Reserva una amenidad en nombre de una vivienda con asignación y confirmación inmediata en el calendario.
          </DialogDescription>
        </DialogHeader>

        {feedback && (
          <div
            className={`flex items-start gap-2.5 rounded-2xl p-3.5 text-xs font-medium ${
              feedback.type === 'success'
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* AMENIDAD */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Amenidad <span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedAmenityId}
              onChange={(e) => setSelectedAmenityId(e.target.value)}
              required
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 shadow-xs focus:border-blue-500 focus:outline-hidden"
            >
              {amenities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.category}) · Capacidad {a.capacity || 'N/A'}
                </option>
              ))}
            </select>
          </div>

          {/* VIVIENDA / RESIDENTE TITULAR */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Vivienda / Residente Titular <span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedUnitId}
              onChange={(e) => setSelectedUnitId(e.target.value)}
              required
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 shadow-xs focus:border-blue-500 focus:outline-hidden"
            >
              {units.map((u) => (
                <option key={u.unitId} value={u.unitId}>
                  {u.unitNumber} {u.residentName ? `· ${u.residentName}` : '· Sin asignar'}
                </option>
              ))}
            </select>
          </div>

          {/* FECHA Y RANGO DE HORARIOS */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Fecha <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={bookingDate}
                onChange={(e) => setBookingDate(e.target.value)}
                required
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 shadow-xs focus:border-blue-500 focus:outline-hidden"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Hora Inicio <span className="text-rose-500">*</span>
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 shadow-xs focus:border-blue-500 focus:outline-hidden"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Hora Fin <span className="text-rose-500">*</span>
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 shadow-xs focus:border-blue-500 focus:outline-hidden"
              />
            </div>
          </div>

          {/* CHECKBOX APROBACIÓN INMEDIATA */}
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <input
              type="checkbox"
              id="isApprovedImmediate"
              checked={isApprovedImmediate}
              onChange={(e) => setIsApprovedImmediate(e.target.checked)}
              className="h-4 w-4 rounded-md border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="isApprovedImmediate" className="cursor-pointer text-xs font-semibold text-slate-700 select-none">
              Aprobar y confirmar de inmediato
              <span className="block text-[11px] font-normal text-slate-500">
                El evento quedará marcado como CONFIRMED y se pintará directamente en el calendario.
              </span>
            </label>
          </div>

          {/* MOTIVO / NOTAS */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">
              Motivo o Notas <span className="text-xs font-normal text-slate-400">(Opcional)</span>
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Evento privado autorizado, reunión de colonos, festejo familiar..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 shadow-xs focus:border-blue-500 focus:outline-hidden"
            />
          </div>

          <DialogFooter className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setIsOpen(false)}
              className="min-h-[44px] rounded-xl border-slate-200 text-xs font-semibold"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-[44px] rounded-xl bg-blue-700 px-5 text-xs font-semibold text-white shadow-xs hover:bg-blue-800"
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Guardando...
                </>
              ) : (
                'Crear Reservación'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
