import { format, parseISO } from 'date-fns';

/** "14–17 Aug 2026", or a single date, or empty. */
export function formatDateRange(start: string | null, end: string | null): string {
  if (!start && !end) return '';
  try {
    if (start && end) {
      const s = parseISO(start);
      const e = parseISO(end);
      const sameMonth = s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear();
      if (sameMonth) return `${format(s, 'd')}–${format(e, 'd MMM yyyy')}`;
      return `${format(s, 'd MMM')} – ${format(e, 'd MMM yyyy')}`;
    }
    const only = parseISO((start ?? end)!);
    return format(only, 'd MMM yyyy');
  } catch {
    return '';
  }
}

export function formatShortDate(date: string | null): string {
  if (!date) return '';
  try {
    return format(parseISO(date), 'd MMM');
  } catch {
    return '';
  }
}
