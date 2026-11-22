/**
 * Utilidad centralizada de fecha, hora y día de la semana con zona horaria del clúster.
 * Previene desfases entre servidores ejecutándose en UTC y la hora local (America/Mexico_City).
 */

export const DEFAULT_CLUSTER_TIMEZONE = 'America/Mexico_City';

export interface ClusterDateTime {
  dateStr: string; // YYYY-MM-DD
  timeStr: string; // HH:MM (24h)
  dayOfWeek: number; // 1 = Lunes, 2 = Martes, ..., 7 = Domingo (ISO 8601)
  year: number;
  month: number; // 1 - 12
  day: number; // 1 - 31
  hours: number; // 0 - 23
  minutes: number; // 0 - 59
  seconds: number; // 0 - 59
  timeZone: string;
}

export function getClusterDateTime(
  referenceDate: Date = new Date(),
  timeZone: string = DEFAULT_CLUSTER_TIMEZONE
): ClusterDateTime {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(referenceDate);
  const p: Record<string, string> = {};
  for (const part of parts) p[part.type] = part.value;

  const y = parseInt(p.year, 10);
  const m = parseInt(p.month, 10);
  const d = parseInt(p.day, 10);
  const h = parseInt(p.hour, 10);
  const min = parseInt(p.minute, 10);
  const s = parseInt(p.second, 10);

  const localDateObj = new Date(Date.UTC(y, m - 1, d));
  const rawDay = localDateObj.getUTCDay(); // 0=Dom .. 6=Sab
  const dayOfWeek = rawDay === 0 ? 7 : rawDay; // 1=Lun .. 7=Dom

  return {
    dateStr: `${p.year}-${p.month}-${p.day}`,
    timeStr: `${p.hour}:${p.minute}`,
    dayOfWeek,
    year: y,
    month: m,
    day: d,
    hours: h,
    minutes: min,
    seconds: s,
    timeZone,
  };
}

export function getClusterTodayStr(
  referenceDate: Date = new Date(),
  timeZone: string = DEFAULT_CLUSTER_TIMEZONE
): string {
  return getClusterDateTime(referenceDate, timeZone).dateStr;
}

export function getClusterTimeStr(
  referenceDate: Date = new Date(),
  timeZone: string = DEFAULT_CLUSTER_TIMEZONE
): string {
  return getClusterDateTime(referenceDate, timeZone).timeStr;
}
