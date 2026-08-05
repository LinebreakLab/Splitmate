import { describe, expect, it } from 'vitest';
import { centsToInputString, formatCents, parseDollarsToCents } from '@/lib/money/format';

describe('formatCents', () => {
  it('formats AUD by default', () => {
    expect(formatCents(12889)).toBe('$128.89');
    expect(formatCents(0)).toBe('$0.00');
    expect(formatCents(100000)).toBe('$1,000.00');
  });

  it('formats negatives', () => {
    expect(formatCents(-12889)).toBe('-$128.89');
  });

  it('can prefix positive values with a sign for balance display', () => {
    expect(formatCents(6000, { signed: true })).toBe('+$60.00');
    expect(formatCents(-6000, { signed: true })).toBe('-$60.00');
    expect(formatCents(0, { signed: true })).toBe('$0.00');
  });
});

describe('centsToInputString', () => {
  it('renders exact two-decimal strings with no floating-point artefacts', () => {
    expect(centsToInputString(12889)).toBe('128.89');
    expect(centsToInputString(5)).toBe('0.05');
    expect(centsToInputString(100)).toBe('1.00');
    expect(centsToInputString(-2500)).toBe('-25.00');
  });
});

describe('parseDollarsToCents', () => {
  it('parses plain and formatted dollar strings', () => {
    expect(parseDollarsToCents('128.89')).toBe(12889);
    expect(parseDollarsToCents('$1,289.00')).toBe(128900);
    expect(parseDollarsToCents('1289')).toBe(128900);
    expect(parseDollarsToCents('  12.5 ')).toBe(1250);
  });

  it('parses numbers', () => {
    expect(parseDollarsToCents(128.89)).toBe(12889);
    expect(parseDollarsToCents(0)).toBe(0);
  });

  it('rounds more than two decimal places to the nearest cent', () => {
    expect(parseDollarsToCents('128.899')).toBe(12890);
    expect(parseDollarsToCents('0.004')).toBe(0);
  });

  it('returns null for invalid input', () => {
    expect(parseDollarsToCents('')).toBeNull();
    expect(parseDollarsToCents('abc')).toBeNull();
    expect(parseDollarsToCents('1.2.3')).toBeNull();
    expect(parseDollarsToCents('.')).toBeNull();
  });

  it('round-trips with centsToInputString', () => {
    for (const cents of [0, 5, 100, 12889, 128900, 999999]) {
      expect(parseDollarsToCents(centsToInputString(cents))).toBe(cents);
    }
  });
});
