/** Fecha "YYYY-MM-DD" en la zona horaria del hogar. */
export function getLocalDateStr(timezone: string, date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const map: Record<string, string> = {};
    for (const part of parts) {
      if (part.type !== 'literal') map[part.type] = part.value;
    }
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/** Mediodía UTC del día: evita saltos de fecha al formatear. */
export function parseDateOnly(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1, 12));
}

export function formatLongDate(dateStr: string): string {
  const formatted = new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(parseDateOnly(dateStr));
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatShortDay(dateStr: string): string {
  return new Intl.DateTimeFormat('es-MX', {
    weekday: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(parseDateOnly(dateStr));
}

/** "08:00" → "8:00 a. m." */
export function formatTimeLabel(time: string): string {
  const [hourStr, minute] = time.split(':');
  const hour = Number(hourStr);
  if (!Number.isFinite(hour)) return time;
  const suffix = hour < 12 ? 'a. m.' : 'p. m.';
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}:${minute ?? '00'} ${suffix}`;
}

export function formatClock(iso: string, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: timezone,
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function percent(value: number): number {
  return Math.round(Math.max(0, Math.min(1, value)) * 100);
}
