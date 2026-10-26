'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Send,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BookingDateField } from '@/modules/amenities/booking-date-field';
import { createReservation } from '@/modules/amenities/actions';

interface ResidentBookingFormProps {
  amenityId: string;
  amenityName: string;
  rules: {
    open_time?: string;
    close_time?: string;
    is_full_day?: boolean;
    capacity: number;
  };
  availableDays: number[];
  bookedDates: string[];
  today: string;
  blocked: boolean;
}

export function ResidentBookingForm({
  amenityId,
  amenityName,
  rules,
  availableDays,
  bookedDates,
  today,
  blocked,
}: ResidentBookingFormProps) {
  const router = useRouter();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting || blocked) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const form = e.currentTarget;
    const formData = new FormData(form);
    formData.set('amenityId', amenityId);

    try {
      const res = await createReservation(formData);

      if (res.success) {
        setSuccessMessage(
          '¡Solicitud enviada con éxito! Tu reservación está pendiente de aprobación por la administración.'
        );
        setErrorMessage(null);
        form.reset();
        router.refresh();
      } else {
        setErrorMessage(
          res.error ||
            'Ya existe una reservación registrada para este horario o tu solicitud ya fue enviada previamente.'
        );
        setSuccessMessage(null);
      }
    } catch (err: any) {
      console.error('Error al enviar reservación:', err);
      setErrorMessage(
        err?.message ||
          'Ya existe una reservación registrada para este horario o tu solicitud ya fue enviada previamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mt-8 border-t border-slate-100 pt-6">
      <div className="flex items-center gap-2">
        <Calendar className="h-5 w-5 text-blue-600" />
        <h2 className="text-xl font-bold text-slate-900">Solicitar reservación</h2>
      </div>

      {/* BANNER DE ÉXITO */}
      {successMessage && (
        <div
          role="status"
          className="mt-4 animate-in fade-in zoom-in-95 duration-200 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-emerald-950 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div className="flex-1">
              <h4 className="text-sm font-bold text-emerald-900">
                ¡Solicitud de reservación enviada!
              </h4>
              <p className="mt-1 text-xs text-emerald-800 leading-relaxed">
                {successMessage}
              </p>
              <div className="mt-3">
                <Link
                  href="/residente/amenidades#reservaciones"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-emerald-800"
                >
                  <span>Ver mis reservaciones</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BANNER DE ERROR / CONFLICTO */}
      {errorMessage && (
        <div
          role="alert"
          className="mt-4 animate-in fade-in zoom-in-95 duration-200 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-amber-950 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="flex-1">
              <h4 className="text-sm font-bold text-amber-900">Aviso de reservación</h4>
              <p className="mt-1 text-xs text-amber-800 leading-relaxed">{errorMessage}</p>
            </div>
          </div>
        </div>
      )}

      {/* FORMULARIO */}
      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        <BookingDateField
          availableDays={availableDays}
          bookedDates={bookedDates}
          minDate={today}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            <span className="flex items-center gap-1.5 text-xs text-slate-500 uppercase tracking-wider mb-1">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              Hora de inicio
            </span>
            <input
              required
              name="startTime"
              type="time"
              defaultValue={rules.open_time ?? '09:00'}
              disabled={isSubmitting || blocked || rules.is_full_day}
              className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-900 shadow-2xs transition focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-400 min-h-[44px]"
            />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            <span className="flex items-center gap-1.5 text-xs text-slate-500 uppercase tracking-wider mb-1">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              Hora de término
            </span>
            <input
              required
              name="endTime"
              type="time"
              defaultValue={rules.close_time ?? '18:00'}
              disabled={isSubmitting || blocked || rules.is_full_day}
              className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-900 shadow-2xs transition focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-400 min-h-[44px]"
            />
          </label>
        </div>

        <label className="block text-sm font-medium text-slate-700">
          <span className="text-xs text-slate-500 uppercase tracking-wider mb-1 block">
            Notas opcionales para la administración
          </span>
          <textarea
            name="notes"
            maxLength={1000}
            rows={3}
            disabled={isSubmitting || blocked}
            placeholder="Ej. Evento familiar pequeño, requerimos acceso para 10 personas..."
            className="w-full rounded-2xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-400 min-h-[80px]"
          />
        </label>

        <Button
          type="submit"
          disabled={blocked || isSubmitting}
          className="min-h-[48px] w-full rounded-2xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-md shadow-blue-500/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
        >
          {isSubmitting ? (
            <div className="flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-white" />
              <span>Enviando solicitud...</span>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2">
              <Send className="h-4 w-4" />
              <span>Confirmar Reservación</span>
            </div>
          )}
        </Button>
      </form>
    </div>
  );
}
