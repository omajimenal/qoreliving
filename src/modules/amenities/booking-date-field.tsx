'use client';

type BookingDateFieldProps = { availableDays: number[]; bookedDates: string[]; minDate: string };

function formatDate(value: Date): string { return value.toISOString().slice(0, 10); }

export function BookingDateField({ availableDays, bookedDates, minDate }: BookingDateFieldProps) {
  const booked = new Set(bookedDates);
  const start = new Date(`${minDate}T00:00:00.000Z`);
  const options: Array<{ value: string; disabled: boolean; label: string }> = [];
  for (let offset = 0; offset < 366; offset += 1) {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + offset);
    const value = formatDate(date);
    const dayIndex = date.getUTCDay() === 0 ? 7 : date.getUTCDay();
    const isBooked = booked.has(value);
    const isAvailable = availableDays.includes(dayIndex);
    options.push({ value, disabled: isBooked || !isAvailable, label: `${value} · ${isBooked ? 'Fecha ya reservada' : !isAvailable ? 'Día no disponible' : 'Disponible'}` });
  }

  return <label className="block text-sm text-slate-300">Fecha<select required className="mt-1 w-full rounded-lg bg-slate-800 p-3" name="bookingDate" defaultValue=""><option disabled value="">Selecciona una fecha</option>{options.map((option) => <option disabled={option.disabled} key={option.value} title={option.disabled ? option.label : undefined} value={option.value}>{option.label}</option>)}</select><span className="mt-1 block text-xs text-slate-500">Las fechas reservadas y los días no habilitados aparecen bloqueados.</span></label>;
}
