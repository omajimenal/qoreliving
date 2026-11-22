'use client';

import React, { useMemo, useState } from 'react';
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
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BookingDateField } from '@/modules/amenities/booking-date-field';
import { createReservation } from '@/modules/amenities/actions';
import {
  buildBookingDateOptions,
  type BuildBookingDateOptionsInput,
} from '@/modules/amenities/booking-dates';

interface ResidentBookingFormProps {
  amenityId: string;
  amenityName: string;
  rules: {
    open_time?: string;
    close_time?: string;
    is_full_day?: boolean;
    capacity: number;
  };
  dateOptionsInput: BuildBookingDateOptionsInput;
  canHostCommunityEvents?: boolean;
  blocked: boolean;
  reservationMode?: 'ADMIN_ONLY' | 'WEIGHTED_LOTTERY' | 'INSTANT_FCFS';
}

export function ResidentBookingForm({
  amenityId,
  amenityName,
  rules,
  dateOptionsInput,
  canHostCommunityEvents = false,
  blocked,
  reservationMode = 'INSTANT_FCFS',
}: ResidentBookingFormProps) {
  const router = useRouter();

  const [isOfficialEvent, setIsOfficialEvent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Generar opciones dinámicamente según si se activó evento oficial
  const dateOptions = useMemo(() => {
    return buildBookingDateOptions(dateOptionsInput, isOfficialEvent);
  }, [dateOptionsInput, isOfficialEvent]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting || blocked) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const form = e.currentTarget;
    const formData = new FormData(form);
    formData.set('amenityId', amenityId);
    if (isOfficialEvent) {
      formData.set('isOfficialEvent', 'true');
    }

    try {
      const res = await createReservation(formData);

      if (res.success) {
        setSuccessMessage(
          '¡Solicitud enviada con éxito! Tu reservación está pendiente de confirmación por la administración.'
        );
        setErrorMessage(null);
        form.reset();
        setIsOfficialEvent(false);
        router.refresh();
      } else {
        setErrorMessage(
          res.error ||
            'No fue posible procesar la reservación debido a políticas condominales.'
        );
        setSuccessMessage(null);
      }
    } catch (err: any) {
      console.error('Error al enviar reservación:', err);
      setErrorMessage(
        err?.message ||
          'Ocurrió un error inesperado al procesar tu solicitud.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (reservationMode === 'ADMIN_ONLY' && !canHostCommunityEvents) {
    return (
      <div className="mt-8 border-t border-slate-100 dark:border-slate-800/60 pt-6 space-y-4">
        <div className="rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/40 p-4 text-xs text-blue-900 dark:text-blue-200">
          <p className="font-bold text-sm">Apartado asistido por Administración</p>
          <p className="mt-1 text-blue-800 dark:text-blue-300 leading-relaxed">
            La reservación de <strong>{amenityName}</strong> opera bajo modalidad de registro administrativo. Consulta a continuación las fechas disponibles del calendario y solicita tu apartado directamente con la administración de tu privada.
          </p>
        </div>
        <BookingDateField options={dateOptions} disabled />
      </div>
    );
  }

  return (
    <div className="mt-8 border-t border-slate-100 dark:border-slate-800/60 pt-6">
      <div className="flex items-center gap-2">
        <Calendar className="h-5 w-5 text-[#00875a] dark:text-emerald-400" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Solicitar reservación</h2>
      </div>

      {/* BANNER DE ÉXITO */}
      {successMessage && (
        <div
          role="status"
          className="mt-4 animate-in fade-in zoom-in-95 duration-200 rounded-2xl border border-emerald-400/30 dark:border-emerald-500/40 bg-emerald-50/90 dark:bg-emerald-950/40 p-4 text-emerald-950 dark:text-emerald-200 shadow-xs liquid-glass-subtle"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#00875a] dark:text-emerald-400" />
            <div className="flex-1">
              <h4 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                ¡Solicitud de reservación enviada!
              </h4>
              <p className="mt-1 text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                {successMessage}
              </p>
              <div className="mt-3">
                <Link
                  href="/residente/amenidades#reservaciones"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#00875a] hover:bg-[#00734c] px-4 py-1.5 text-xs font-bold text-white shadow-sm transition liquid-pill"
                >
                  <span>Ver mis reservaciones</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BANNER DE ERROR / AVISO CLARO */}
      {errorMessage && (
        <div
          role="alert"
          className="mt-4 animate-in fade-in zoom-in-95 duration-200 rounded-2xl border border-amber-300/70 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/40 p-4 text-amber-950 dark:text-amber-200 shadow-xs liquid-glass-subtle"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="flex-1">
              <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200">Aviso de reservación</h4>
              <p className="mt-1 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">{errorMessage}</p>
            </div>
          </div>
        </div>
      )}

      {/* FORMULARIO */}
      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        {/* PRIVILEGIO DE COMITÉ: EVENTO OFICIAL / ASAMBLEA COMUNAL */}
        {canHostCommunityEvents && (
          <div className="rounded-[1.75rem] border border-emerald-400/30 dark:border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-950/40 p-4 transition-colors liquid-glass-subtle">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                name="isOfficialEvent"
                checked={isOfficialEvent}
                onChange={(e) => setIsOfficialEvent(e.target.checked)}
                disabled={isSubmitting || blocked}
                className="mt-0.5 h-5 w-5 rounded-lg border-emerald-300 text-[#00875a] focus:ring-[#00875a]"
              />
              <div className="space-y-1">
                <span className="text-sm font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                  <ShieldCheck size={16} className="text-[#00875a] dark:text-emerald-400" />
                  Evento Oficial / Asamblea Comunal
                </span>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                  Facultad de Mesa Directiva: Desbloquea los días entre semana (lunes a viernes) para actividades oficiales, mesas de trabajo y asambleas de colonos.
                </p>
              </div>
            </label>
          </div>
        )}

        {/* SELECTOR DE FECHAS DINÁMICAS */}
        <BookingDateField options={dateOptions} disabled={isSubmitting || blocked} />

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 font-bold">
              <Clock className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
              Hora de inicio
            </span>
            <input
              required
              name="startTime"
              type="time"
              defaultValue={rules.open_time ?? '09:00'}
              disabled={isSubmitting || blocked || rules.is_full_day}
              className="h-12 w-full rounded-2xl liquid-input px-4 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-400 min-h-[46px]"
            />
          </label>

          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 font-bold">
              <Clock className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
              Hora de término
            </span>
            <input
              required
              name="endTime"
              type="time"
              defaultValue={rules.close_time ?? '18:00'}
              disabled={isSubmitting || blocked || rules.is_full_day}
              className="h-12 w-full rounded-2xl liquid-input px-4 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-400 min-h-[46px]"
            />
          </label>
        </div>

        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          <span className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 block font-bold">
            Notas opcionales para la administración
          </span>
          <textarea
            name="notes"
            maxLength={1000}
            rows={3}
            disabled={isSubmitting || blocked}
            placeholder="Ej. Evento familiar pequeño, asamblea de vecinos, requerimos acceso para 10 personas..."
            className="w-full rounded-2xl liquid-input p-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none disabled:bg-slate-100 dark:disabled:bg-slate-800 min-h-[80px]"
          />
        </label>

        {/* BOTÓN PRIMARIO CON BRANDING VERDE ESMERALDA */}
        <Button
          type="submit"
          disabled={blocked || isSubmitting}
          className="min-h-[50px] w-full rounded-full bg-gradient-to-r from-[#00875a] to-[#00a36c] hover:opacity-95 px-5 text-sm font-bold text-white shadow-md shadow-emerald-700/20 transition-all disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 liquid-pill"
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
