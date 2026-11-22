'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  CalendarPlus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  ShieldAlert,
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
import { checkUnitAmenityEligibilityAction, createAdminBooking } from './actions';
import type { AmenityEligibilityResult } from './amenity-eligibility';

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

function getNextMonthFirstSaturday(): string {
  const now = new Date();
  const nextMonthYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
  const nextMonthIdx = now.getMonth() === 11 ? 0 : now.getMonth() + 1;
  for (let d = 1; d <= 7; d++) {
    const dt = new Date(Date.UTC(nextMonthYear, nextMonthIdx, d));
    if (dt.getUTCDay() === 6) {
      return dt.toISOString().slice(0, 10);
    }
  }
  return new Date().toISOString().slice(0, 10);
}

const RESERVATION_MODE_LABELS: Record<string, string> = {
  ADMIN_ONLY: 'Solo Administración (Asistido)',
  WEIGHTED_LOTTERY: 'Sorteo Ponderado (Días 20-22)',
  INSTANT_FCFS: 'Apartado Directo (Día 20)',
};

export function AdminBookingModal({ amenities, units }: AdminBookingModalProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [selectedAmenityId, setSelectedAmenityId] = useState(amenities[0]?.id || '');
  const [selectedUnitId, setSelectedUnitId] = useState(units[0]?.unitId || '');
  const [bookingDate, setBookingDate] = useState(getNextMonthFirstSaturday);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('18:00');
  const [isApprovedImmediate, setIsApprovedImmediate] = useState(true);
  const [forceOverride, setForceOverride] = useState(false);
  const [notes, setNotes] = useState('');

  const [eligibility, setEligibility] = useState<AmenityEligibilityResult | null>(null);
  const [checkingEligibility, setCheckingEligibility] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (!isOpen || !selectedUnitId || !selectedAmenityId) return;
    let active = true;
    setCheckingEligibility(true);
    setForceOverride(false);

    checkUnitAmenityEligibilityAction(selectedUnitId, selectedAmenityId, bookingDate)
      .then((res) => {
        if (active) setEligibility(res);
      })
      .catch((err) => {
        console.warn('Error al validar elegibilidad de vivienda:', err);
      })
      .finally(() => {
        if (active) setCheckingEligibility(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, selectedUnitId, selectedAmenityId, bookingDate]);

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
    formData.set('forceOverride', forceOverride ? 'true' : 'false');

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

  const canSubmitBooking =
    !isPending &&
    !checkingEligibility &&
    (eligibility === null || eligibility.eligible || forceOverride);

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

      <DialogContent className="max-w-lg rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-6 shadow-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl font-extrabold text-slate-900 dark:text-white">
            Registrar Reservación Directa
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
            Reserva una amenidad en nombre de una vivienda con asignación y confirmación inmediata en el calendario.
          </DialogDescription>
        </DialogHeader>

        {feedback && (
          <div
            className={`flex items-start gap-2.5 rounded-2xl p-3.5 text-xs font-medium ${
              feedback.type === 'success'
                ? 'border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                : 'border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300'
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
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Amenidad <span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedAmenityId}
              onChange={(e) => setSelectedAmenityId(e.target.value)}
              required
              className="min-h-[44px] w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 px-3 text-xs font-medium text-slate-800 dark:text-white shadow-xs focus:border-blue-500 focus:outline-hidden"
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
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Vivienda / Residente Titular <span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedUnitId}
              onChange={(e) => setSelectedUnitId(e.target.value)}
              required
              className="min-h-[44px] w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 px-3 text-xs font-medium text-slate-800 dark:text-white shadow-xs focus:border-blue-500 focus:outline-hidden"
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
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Fecha <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={bookingDate}
                onChange={(e) => setBookingDate(e.target.value)}
                required
                className="min-h-[44px] w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 px-3 text-xs font-medium text-slate-800 dark:text-white shadow-xs focus:border-blue-500 focus:outline-hidden"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Hora Inicio <span className="text-rose-500">*</span>
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
                className="min-h-[44px] w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 px-3 text-xs font-medium text-slate-800 dark:text-white shadow-xs focus:border-blue-500 focus:outline-hidden"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Hora Fin <span className="text-rose-500">*</span>
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
                className="min-h-[44px] w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 px-3 text-xs font-medium text-slate-800 dark:text-white shadow-xs focus:border-blue-500 focus:outline-hidden"
              />
            </div>
          </div>

          {/* PANEL EN VIVO DE ELEGIBILIDAD EQUITATIVA */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-white/10 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {checkingEligibility ? (
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                ) : eligibility?.eligible ? (
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                ) : (
                  <ShieldAlert className="h-4 w-4 text-rose-600" />
                )}
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {checkingEligibility
                    ? 'Evaluando elegibilidad equitativa...'
                    : eligibility?.eligible
                      ? 'Vivienda Apta para Reservar'
                      : 'Vivienda No Elegible'}
                </span>
              </div>
              {eligibility && (
                <span className="rounded-lg border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/20 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-300">
                  {RESERVATION_MODE_LABELS[eligibility.details.reservationMode] ??
                    eligibility.details.reservationMode}
                </span>
              )}
            </div>

            {eligibility && !checkingEligibility && (
              <>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-800 p-2">
                    <p className="text-[10px] text-slate-400">Solvencia</p>
                    <p
                      className={`font-bold ${
                        eligibility.details.isSolvent ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {eligibility.details.isSolvent ? 'Al corriente' : 'Con adeudo'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-800 p-2">
                    <p className="text-[10px] text-slate-400">Cupo anual</p>
                    <p className="font-bold text-slate-800 dark:text-slate-200">
                      {eligibility.details.bookingsThisYear} /{' '}
                      {eligibility.details.maxPerYear ?? '∞'} reservas
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-800 p-2">
                    <p className="text-[10px] text-slate-400">
                      Enfriamiento ({eligibility.details.cooldownMonths ?? 3}m)
                    </p>
                    <p className="font-bold text-slate-800 dark:text-slate-200 truncate">
                      {eligibility.details.lastBookingDate
                        ? `Últ.: ${eligibility.details.lastBookingDate}`
                        : 'Sin previas'}
                    </p>
                  </div>
                </div>

                {!eligibility.eligible && eligibility.reasons.length > 0 && (
                  <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/90 dark:bg-rose-500/15 p-2.5 text-xs text-rose-800 dark:text-rose-300 space-y-1">
                    <p className="font-bold text-[11px] uppercase tracking-wider text-rose-900 dark:text-rose-200">
                      Motivos de rechazo detectados:
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                      {eligibility.reasons.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>

                    <label className="mt-2 flex items-center gap-2 pt-2 border-t border-rose-200/70 dark:border-rose-500/30 cursor-pointer text-[11px] font-semibold text-rose-900 dark:text-rose-200">
                      <input
                        type="checkbox"
                        checked={forceOverride}
                        onChange={(e) => setForceOverride(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-rose-300 text-rose-700"
                      />
                      <span>Autorizar por excepción administrativa (omitir bloqueo)</span>
                    </label>
                  </div>
                )}
              </>
            )}
          </div>

          {/* CHECKBOX APROBACIÓN INMEDIATA */}
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-slate-800/50 p-3.5">
            <input
              type="checkbox"
              id="isApprovedImmediate"
              checked={isApprovedImmediate}
              onChange={(e) => setIsApprovedImmediate(e.target.checked)}
              className="h-4 w-4 rounded-md border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="isApprovedImmediate" className="cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300 select-none">
              Aprobar y confirmar de inmediato
              <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400">
                El evento quedará marcado como CONFIRMED y se pintará directamente en el calendario.
              </span>
            </label>
          </div>

          {/* MOTIVO / NOTAS */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Motivo o Notas <span className="text-xs font-normal text-slate-400">(Opcional)</span>
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Evento privado autorizado, reunión de colonos, festejo familiar..."
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 p-3 text-xs text-slate-800 dark:text-white shadow-xs focus:border-blue-500 focus:outline-hidden placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>

          <DialogFooter className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setIsOpen(false)}
              className="min-h-[44px] rounded-xl border-slate-200 dark:border-white/10 text-xs font-semibold dark:text-slate-300"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={!canSubmitBooking}
              className="min-h-[44px] rounded-xl bg-blue-700 px-5 text-xs font-semibold text-white shadow-xs hover:bg-blue-800 disabled:opacity-50"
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
