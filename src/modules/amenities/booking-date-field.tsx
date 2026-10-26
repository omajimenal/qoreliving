'use client';

import type { BookingDateOption } from './booking-dates';

interface BookingDateFieldProps {
  options: BookingDateOption[];
  disabled?: boolean;
}

export function BookingDateField({ options, disabled = false }: BookingDateFieldProps) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      <span className="mb-1 block text-xs uppercase tracking-wider text-slate-500 font-semibold">
        Fecha deseada <span className="text-rose-500">*</span>
      </span>
      <select
        required
        disabled={disabled}
        className="h-12 min-h-[44px] w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-900 shadow-2xs transition focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-100 disabled:bg-slate-100 disabled:text-slate-400"
        name="bookingDate"
        defaultValue=""
      >
        <option disabled value="">
          Selecciona una fecha disponible...
        </option>
        {options.map((option) => (
          <option
            disabled={option.disabled}
            key={option.value}
            title={option.disabled ? option.label : undefined}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>
      <span className="mt-1.5 block text-xs text-slate-400">
        Las fechas con eventos confirmados, en revisión o fuera de cupo aparecen bloqueadas automáticamente.
      </span>
    </label>
  );
}
