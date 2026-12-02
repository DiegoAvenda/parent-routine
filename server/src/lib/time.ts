export interface LocalParts {
  dateStr: string;
  time: string;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timezone: string): Intl.DateTimeFormat {
  const cached = formatterCache.get(timezone);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  formatterCache.set(timezone, formatter);
  return formatter;
}

export function isValidTimeZone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

/** Fecha ("YYYY-MM-DD") y hora ("HH:mm") locales del hogar. */
export function getLocalParts(timezone: string, date = new Date()): LocalParts {
  const safeZone = isValidTimeZone(timezone) ? timezone : 'America/Mexico_City';
  const parts: Record<string, string> = {};
  for (const part of getFormatter(safeZone).formatToParts(date)) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }
  const hour = parts.hour === '24' ? '00' : parts.hour ?? '00';
  return {
    dateStr: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${hour}:${parts.minute ?? '00'}`,
  };
}

export function getLocalDateStr(timezone: string, date = new Date()): string {
  return getLocalParts(timezone, date).dateStr;
}

export function dayDiff(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return -1;
  return Math.round((end - start) / 86_400_000);
}

/** ¿La rutina toca hoy según su intervalo (p. ej. cada 15 días)? */
export function isRoutineDueOn(
  routine: { startDate: string; intervalDays: number },
  dateStr: string,
): boolean {
  const diff = dayDiff(routine.startDate, dateStr);
  if (diff < 0) return false;
  const interval = Math.max(1, routine.intervalDays || 1);
  return diff % interval === 0;
}

export function isDateStr(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function isTimeStr(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** Últimos N días terminando en endDate, del más antiguo al más reciente. */
export function lastNDates(endDate: string, days: number): string[] {
  const end = Date.parse(`${endDate}T00:00:00Z`);
  const result: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    result.push(new Date(end - i * 86_400_000).toISOString().slice(0, 10));
  }
  return result;
}

/** "08:00" → "8:00 a. m." para mensajes y notificaciones. */
export function formatTimeLabel(time: string): string {
  const [hourStr, minute] = time.split(':');
  const hour = Number(hourStr);
  const suffix = hour < 12 ? 'a. m.' : 'p. m.';
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}:${minute} ${suffix}`;
}
