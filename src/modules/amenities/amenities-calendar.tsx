'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  Home,
  User,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { reviewBooking, type BookingWithDetails } from './actions';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const DAY_NAMES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function getAmenityColor(category: string, name: string) {
  const lower = name.toLowerCase();
  if (category === 'CLUBHOUSE' || lower.includes('club')) {
    return {
      bg: 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30 hover:bg-rose-100 dark:hover:bg-rose-500/25',
      dot: 'bg-rose-500',
      badge: 'border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300',
      border: 'border-rose-500',
      label: 'Casa Club',
    };
  }
  if (category === 'GRILL' || lower.includes('asador')) {
    return {
      bg: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30 hover:bg-emerald-100 dark:hover:bg-emerald-500/25',
      dot: 'bg-emerald-500',
      badge: 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
      border: 'border-emerald-500',
      label: 'Asadores',
    };
  }
  if (category === 'POOL' || lower.includes('alberca')) {
    return {
      bg: 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30 hover:bg-sky-100 dark:hover:bg-sky-500/25',
      dot: 'bg-sky-500',
      badge: 'border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300',
      border: 'border-sky-500',
      label: 'Alberca',
    };
  }
  return {
    bg: 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30 hover:bg-amber-100 dark:hover:bg-amber-500/25',
    dot: 'bg-amber-500',
    badge: 'border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300',
    border: 'border-amber-500',
    label: name,
  };
}

export function AmenitiesCalendar({
  bookings,
}: {
  bookings: BookingWithDetails[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Fecha visible (default: Octubre 2026)
  const [currentYear, setCurrentYear] = useState(2026);
  const [currentMonth, setCurrentMonth] = useState(9); // 0-indexed: 9 = Octubre
  const [selectedBooking, setSelectedBooking] = useState<BookingWithDetails | null>(null);
  const [selectedDateBookings, setSelectedDateBookings] = useState<{
    dateStr: string;
    items: BookingWithDetails[];
  } | null>(null);

  // Navegar meses
  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    setCurrentMonth(9); // Octubre 2026 en entorno de pruebas
    setCurrentYear(2026);
  };

  // Cálculos de días en el mes
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
  // Ajuste a Lunes = 0, Domingo = 6
  let startingDayOfWeek = firstDayOfMonth.getDay() - 1;
  if (startingDayOfWeek === -1) startingDayOfWeek = 6;

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const [selectedAmenityFilter, setSelectedAmenityFilter] = useState<'ALL' | 'CLUBHOUSE' | 'GRILL' | 'POOL'>('ALL');

  // Mapear reservaciones por fecha en formato YYYY-MM-DD
  // FILTRADO ESTRICTO: Solo eventos con estatus 'CONFIRMED' o 'APPROVED'
  // Las reservas 'REJECTED' o 'CANCELLED' no deben pintarse en el calendario
  const bookingsByDate: Record<string, BookingWithDetails[]> = {};
  for (const b of bookings) {
    if (b.status === 'CONFIRMED' || (b.status as string) === 'APPROVED') {
      const matchCategory =
        selectedAmenityFilter === 'ALL' ||
        (selectedAmenityFilter === 'CLUBHOUSE' && (b.amenityCategory === 'CLUBHOUSE' || b.amenityName.toLowerCase().includes('club'))) ||
        (selectedAmenityFilter === 'GRILL' && (b.amenityCategory === 'GRILL' || b.amenityName.toLowerCase().includes('asador'))) ||
        (selectedAmenityFilter === 'POOL' && (b.amenityCategory === 'POOL' || b.amenityName.toLowerCase().includes('alberca')));

      if (matchCategory) {
        if (!bookingsByDate[b.bookingDate]) {
          bookingsByDate[b.bookingDate] = [];
        }
        bookingsByDate[b.bookingDate].push(b);
      }
    }
  }

  const handleDecision = (bookingId: string, decision: 'APPROVE' | 'REJECT') => {
    startTransition(async () => {
      await reviewBooking(bookingId, decision);
      setSelectedBooking(null);
      router.refresh();
    });
  };

  const totalMonthEvents = Object.values(bookingsByDate).reduce((sum, list) => sum + list.length, 0);

  return (
    <div className="space-y-4">
      {/* HEADER DE CONTROL Y NAVEGACIÓN FLEXIBLE EN 3 FILAS */}
      <div className="rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-3.5 sm:p-5 shadow-sm">
        {/* FILA 1: NAVEGACIÓN DE MES (Sin posiciones absolutas) */}
        <div className="flex items-center justify-between gap-2 w-full mb-3">
          {/* Izquierda: Botón anterior < */}
          <button
            type="button"
            onClick={handlePrevMonth}
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 transition shadow-xs active:scale-95"
            aria-label="Mes anterior"
          >
            <ChevronLeft size={18} />
          </button>

          {/* Centro: Título del mes y año */}
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white text-center truncate flex-1 min-w-0 px-2">
            {MONTH_NAMES[currentMonth]} {currentYear}
          </h2>

          {/* Derecha: Botón siguiente > y botón "Hoy / Mes actual" */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleNextMonth}
              className="h-9 w-9 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 transition shadow-xs active:scale-95"
              aria-label="Mes siguiente"
            >
              <ChevronRight size={18} />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="h-9 px-2.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition active:scale-95 flex items-center gap-1"
            >
              <CalendarIcon size={14} className="text-slate-500 dark:text-slate-400 hidden sm:inline" />
              <span>Hoy</span>
            </button>
          </div>
        </div>

        {/* FILA 2: ACCIONES SECUNDARIAS / RESUMEN DE AGENDA */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pt-2.5 border-t border-slate-100 dark:border-white/10 text-xs">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Agenda confirmada:</span>
            <span className="rounded-lg bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-0.5 font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/30">
              {totalMonthEvents} {totalMonthEvents === 1 ? 'reserva activa' : 'reservas activas'}
            </span>
          </div>

          <div className="text-[11px] text-slate-400 dark:text-slate-500">
            Toca un evento para ver o validar expediente
          </div>
        </div>

        {/* FILA 3: FILTROS DE AMENIDADES CON SCROLL HORIZONTAL FLUIDO */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar w-full pt-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 shrink-0 mr-0.5">
            Filtrar:
          </span>
          <button
            type="button"
            onClick={() => setSelectedAmenityFilter('ALL')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shrink-0 transition active:scale-95 ${
              selectedAmenityFilter === 'ALL'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                : 'border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            <span>Todas</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedAmenityFilter('CLUBHOUSE')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shrink-0 transition active:scale-95 border ${
              selectedAmenityFilter === 'CLUBHOUSE'
                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                : 'border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/25'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${selectedAmenityFilter === 'CLUBHOUSE' ? 'bg-white' : 'bg-rose-500'}`} />
            <span>Casa Club</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedAmenityFilter('GRILL')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shrink-0 transition active:scale-95 border ${
              selectedAmenityFilter === 'GRILL'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${selectedAmenityFilter === 'GRILL' ? 'bg-white' : 'bg-emerald-500'}`} />
            <span>Asadores</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedAmenityFilter('POOL')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shrink-0 transition active:scale-95 border ${
              selectedAmenityFilter === 'POOL'
                ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                : 'border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/25'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${selectedAmenityFilter === 'POOL' ? 'bg-white' : 'bg-sky-500'}`} />
            <span>Alberca</span>
          </button>
        </div>
      </div>

      {/* CUADRÍCULA DEL CALENDARIO */}
      <Card className="rounded-3xl border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/90 p-4 shadow-sm overflow-hidden">
        {/* ENCABEZADOS DE DÍA */}
        <div className="grid grid-cols-7 gap-1 border-b border-slate-100 dark:border-white/10 pb-3 text-center">
          {DAY_NAMES.map((day) => (
            <div key={day} className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {day}
            </div>
          ))}
        </div>

        {/* DÍAS DEL MES */}
        <div className="grid grid-cols-7 gap-1.5 pt-3">
          {/* Celdas vacías previas */}
          {Array.from({ length: startingDayOfWeek }).map((_, i) => (
            <div
              key={`empty-${i}`}
              className="min-h-[90px] rounded-2xl bg-slate-50/40 dark:bg-slate-800/20 p-2 sm:min-h-[110px]"
            />
          ))}

          {/* Días activos */}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const dayNum = i + 1;
            const monthStr = String(currentMonth + 1).padStart(2, '0');
            const dayStr = String(dayNum).padStart(2, '0');
            const dateStr = `${currentYear}-${monthStr}-${dayStr}`;
            const dayBookings = bookingsByDate[dateStr] || [];

            const isToday =
              currentYear === 2026 && currentMonth === 9 && dayNum === 21;

            return (
              <div
                key={dateStr}
                onClick={() => {
                  if (dayBookings.length > 0) {
                    if (dayBookings.length === 1) {
                      setSelectedBooking(dayBookings[0]);
                    } else {
                      setSelectedDateBookings({ dateStr, items: dayBookings });
                    }
                  }
                }}
                className={`group flex min-h-[90px] flex-col rounded-2xl border p-2 transition sm:min-h-[115px] ${
                  dayBookings.length > 0
                    ? 'border-slate-200/90 dark:border-white/10 bg-white dark:bg-slate-800/80 hover:border-blue-300 dark:hover:border-blue-500/50 hover:shadow-xs cursor-pointer'
                    : 'border-slate-100 dark:border-white/5 bg-white/70 dark:bg-slate-800/40'
                } ${isToday ? 'ring-2 ring-blue-500/30' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-grid h-6 w-6 place-items-center rounded-full text-xs font-bold ${
                      isToday
                        ? 'bg-blue-600 text-white'
                        : dayBookings.length > 0
                        ? 'text-slate-900 dark:text-white font-extrabold'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {dayNum}
                  </span>

                  {dayBookings.length > 0 && (
                    <span className="hidden text-[10px] font-semibold text-slate-400 dark:text-slate-500 sm:inline">
                      {dayBookings.length} {dayBookings.length === 1 ? 'evento' : 'eventos'}
                    </span>
                  )}
                </div>

                {/* EVENTOS PINTADOS EN VIVO */}
                <div className="mt-1.5 flex flex-col gap-1 overflow-y-auto">
                  {dayBookings.map((b) => {
                    const color = getAmenityColor(b.amenityCategory, b.amenityName);
                    const isPendingApproval = b.status === 'PENDING_APPROVAL';

                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedBooking(b);
                        }}
                        className={`flex items-center gap-1.5 rounded-xl border px-2 py-1 text-left text-[11px] font-semibold transition ${color.bg} ${
                          isPendingApproval ? 'border-dashed' : ''
                        }`}
                        title={`${b.amenityName} · ${b.unitNumber} (${b.startTime}-${b.endTime})`}
                      >
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${color.dot}`} />
                        <span className="truncate">
                          {color.label} · {b.unitNumber}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* MODAL DE DETALLE DE RESERVACIÓN */}
      {selectedBooking && (
        <Dialog open={!!selectedBooking} onOpenChange={() => setSelectedBooking(null)}>
          <DialogContent className="max-w-md rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            {(() => {
              const color = getAmenityColor(
                selectedBooking.amenityCategory,
                selectedBooking.amenityName
              );
              const isPendingApproval = selectedBooking.status === 'PENDING_APPROVAL';

              return (
                <>
                  <DialogHeader className="text-left">
                    <div className="flex items-center gap-3">
                      <span
                        className={`grid h-12 w-12 place-items-center rounded-2xl text-white ${color.dot}`}
                      >
                        <Sparkles size={22} />
                      </span>
                      <div>
                        <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
                          {selectedBooking.amenityName}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                          Reservada por {selectedBooking.unitNumber} · {selectedBooking.residentName}
                        </DialogDescription>
                      </div>
                    </div>
                  </DialogHeader>

                  <div className="space-y-4 py-2">
                    <div className="rounded-2xl border border-slate-100 dark:border-white/10 bg-slate-50/80 dark:bg-slate-800/50 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-400 dark:text-slate-500">Estado de la reserva</span>
                        <Badge
                          variant="outline"
                          className={
                            isPendingApproval
                              ? 'border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold text-xs'
                              : 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold text-xs'
                          }
                        >
                          {isPendingApproval ? 'Pendiente de aprobación' : 'Confirmada'}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <CalendarIcon size={14} className="text-slate-400 shrink-0" />
                        <span className="font-semibold">{selectedBooking.bookingDate}</span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <Clock size={14} className="text-slate-400 shrink-0" />
                        <span>
                          Horario: {selectedBooking.startTime} a {selectedBooking.endTime} hrs
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <Home size={14} className="text-slate-400 shrink-0" />
                        <span>Vivienda: <strong className="text-slate-900 dark:text-white">{selectedBooking.unitNumber}</strong></span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <User size={14} className="text-slate-400 shrink-0" />
                        <span>Solicitante: <strong className="text-slate-900 dark:text-white">{selectedBooking.residentName}</strong></span>
                      </div>

                      {selectedBooking.notes && (
                        <div className="pt-2 border-t border-slate-200/60 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300">
                          <p className="font-semibold text-slate-500 dark:text-slate-400">Motivo / Notas:</p>
                          <p className="mt-0.5 italic">{selectedBooking.notes}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  <DialogFooter className="mt-3 flex items-center justify-between gap-2">
                    {isPendingApproval ? (
                      <div className="flex w-full items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => handleDecision(selectedBooking.id, 'REJECT')}
                          disabled={isPending}
                          className="min-h-[44px] flex-1 rounded-2xl border-rose-200 dark:border-rose-500/30 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                        >
                          <XCircle className="mr-1.5 h-4 w-4" /> Rechazar
                        </Button>

                        <Button
                          type="button"
                          onClick={() => handleDecision(selectedBooking.id, 'APPROVE')}
                          disabled={isPending}
                          className="min-h-[44px] flex-1 rounded-2xl bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="mr-1.5 h-4 w-4" /> Aprobar
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setSelectedBooking(null)}
                        className="min-h-[44px] w-full rounded-2xl border-slate-200 dark:border-white/10 text-xs font-semibold dark:text-slate-300"
                      >
                        Cerrar
                      </Button>
                    )}
                  </DialogFooter>
                </>
              );
            })()}
          </DialogContent>
        </Dialog>
      )}

      {/* MODAL MÚLTIPLES RESERVACIONES POR DÍA */}
      {selectedDateBookings && (
        <Dialog open={!!selectedDateBookings} onOpenChange={() => setSelectedDateBookings(null)}>
          <DialogContent className="max-w-md rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <DialogHeader className="text-left">
              <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
                Reservaciones del {selectedDateBookings.dateStr}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                Hay {selectedDateBookings.items.length} activos reservados en esta fecha.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2 py-3">
              {selectedDateBookings.items.map((b) => {
                const color = getAmenityColor(b.amenityCategory, b.amenityName);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setSelectedDateBookings(null);
                      setSelectedBooking(b);
                    }}
                    className={`flex min-h-[44px] w-full items-center justify-between rounded-2xl border p-3.5 text-left transition ${color.bg}`}
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{b.amenityName} · {b.unitNumber}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {b.startTime} - {b.endTime} · {b.residentName}
                      </p>
                    </div>
                    <Badge variant="outline" className={`text-xs ${color.badge}`}>
                      {b.status === 'PENDING_APPROVAL' ? 'Pendiente' : 'Confirmada'}
                    </Badge>
                  </button>
                );
              })}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedDateBookings(null)}
                className="min-h-[44px] w-full rounded-2xl border-slate-200 dark:border-white/10 text-xs font-semibold dark:text-slate-300"
              >
                Cerrar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
