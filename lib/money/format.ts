/**
 * Currency helpers. Display and input parsing live at the edges of the engine;
 * everything internal is integer cents.
 */

export interface FormatOptions {
  currency?: string;
  locale?: string;
  /** Prefix positive values with "+" (useful for showing a net balance). */
  signed?: boolean;
}

/**
 * Format integer cents as currency, e.g. 12889 -> "$128.89" (AUD, en-AU).
 * Negative values render as "-$128.89".
 */
export function formatCents(cents: number, options: FormatOptions = {}): string {
  const { currency = 'AUD', locale = 'en-AU', signed = false } = options;
  const formatted = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(cents / 100);
  if (signed && cents > 0) return `+${formatted}`;
  return formatted;
}

/**
 * Turn integer cents into a plain input string like "128.89" (no symbol).
 * Uses integer arithmetic so there is never a floating-point artefact.
 */
export function centsToInputString(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const remainder = abs % 100;
  return `${sign}${dollars}.${String(remainder).padStart(2, '0')}`;
}

/**
 * Parse a user-typed dollar string into integer cents.
 * Accepts values like "128.89", "$1,289.00", "1289", "  12.5 ".
 * Returns null if the input is not a valid money value.
 *
 * More than two decimal places are rounded to the nearest cent (the caller can
 * show the parsed value back so the rounding is visible).
 */
export function parseDollarsToCents(input: string | number): number | null {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return null;
    return Math.round(input * 100);
  }

  const trimmed = input.trim();
  if (trimmed === '') return null;

  const negative = /^-/.test(trimmed);
  // Strip everything except digits and the decimal point.
  const cleaned = trimmed.replace(/[^0-9.]/g, '');
  if (cleaned === '' || cleaned === '.') return null;
  if ((cleaned.match(/\./g) ?? []).length > 1) return null;

  const [intPart = '0', decPart = ''] = cleaned.split('.');

  let cents: number;
  if (decPart.length <= 2) {
    const paddedDec = (decPart + '00').slice(0, 2);
    cents = parseInt(intPart || '0', 10) * 100 + parseInt(paddedDec || '0', 10);
  } else {
    // Round anything beyond 2 dp to the nearest cent.
    cents = Math.round(Number(`${intPart}.${decPart}`) * 100);
  }

  if (!Number.isFinite(cents)) return null;
  return negative ? -cents : cents;
}
