import { describe, expect, it } from 'vitest';
import { computeAllocations } from '@/lib/money/splits';
import type { SplitMember } from '@/lib/money/types';

const member = (id: string, extra: Partial<SplitMember> = {}): SplitMember => ({
  participantId: id,
  isIncluded: true,
  ...extra,
});

const included = (r: ReturnType<typeof computeAllocations>) => {
  if (!r.ok) throw new Error('expected ok result');
  return r.allocations;
};

const sumAlloc = (allocs: { allocatedCents: number }[]) =>
  allocs.reduce((a, b) => a + b.allocatedCents, 0);

describe('equal split', () => {
  it('divides equally among included participants', () => {
    const r = computeAllocations(30000, 'equal', [
      member('a'), member('b'), member('c'), member('d'),
      member('e'), member('f'), member('g'), member('h'),
    ]);
    expect(included(r).map((x) => x.allocatedCents)).toEqual(Array(8).fill(3750));
  });

  it('excludes non-shared participants (payer can be excluded)', () => {
    // One person pays $300 for a BBQ shared by 8 of 10; 2 excluded.
    const members = [
      member('payer'), // payer is included in this split
      member('b'), member('c'), member('d'), member('e'),
      member('f'), member('g'),
      member('veg1', { isIncluded: false }),
      member('h'),
      member('veg2', { isIncluded: false }),
    ];
    const r = computeAllocations(30000, 'equal', members);
    const allocs = included(r);
    expect(allocs.find((a) => a.participantId === 'veg1')!.allocatedCents).toBe(0);
    expect(allocs.find((a) => a.participantId === 'veg2')!.allocatedCents).toBe(0);
    expect(sumAlloc(allocs)).toBe(30000);
    expect(allocs.filter((a) => a.isIncluded)).toHaveLength(8);
  });

  it('supports an expense used only by others (payer excluded from the split)', () => {
    const r = computeAllocations(9000, 'equal', [
      member('payer', { isIncluded: false }),
      member('b'), member('c'), member('d'),
    ]);
    const allocs = included(r);
    expect(allocs.find((a) => a.participantId === 'payer')!.allocatedCents).toBe(0);
    expect(sumAlloc(allocs)).toBe(9000);
  });

  it('allows a zero-dollar expense', () => {
    const r = computeAllocations(0, 'equal', [member('a'), member('b')]);
    expect(sumAlloc(included(r))).toBe(0);
  });
});

describe('weighted split', () => {
  it('allocates proportionally to weights', () => {
    // A=1, B=1, C=0.5 over $100 -> 40, 40, 20
    const r = computeAllocations(10000, 'weighted', [
      member('a', { weight: 1 }),
      member('b', { weight: 1 }),
      member('c', { weight: 0.5 }),
    ]);
    expect(included(r).map((x) => x.allocatedCents)).toEqual([4000, 4000, 2000]);
  });

  it('rejects when all weights are zero', () => {
    const r = computeAllocations(10000, 'weighted', [
      member('a', { weight: 0 }),
      member('b', { weight: 0 }),
    ]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('INVALID_WEIGHT');
  });

  it('rejects negative weights', () => {
    const r = computeAllocations(10000, 'weighted', [member('a', { weight: -1 }), member('b', { weight: 2 })]);
    expect(r.ok).toBe(false);
  });
});

describe('exact split', () => {
  it('accepts allocations that sum to the total', () => {
    const r = computeAllocations(10000, 'exact', [
      member('a', { exactCents: 2500 }),
      member('b', { exactCents: 5000 }),
      member('c', { exactCents: 2500 }),
    ]);
    expect(included(r).map((x) => x.allocatedCents)).toEqual([2500, 5000, 2500]);
  });

  it('rejects allocations that do not sum to the total', () => {
    const r = computeAllocations(10000, 'exact', [
      member('a', { exactCents: 2500 }),
      member('b', { exactCents: 5000 }),
    ]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe('EXACT_MISMATCH');
      expect(r.error.expected).toBe(10000);
      expect(r.error.actual).toBe(7500);
    }
  });
});

describe('percentage split', () => {
  it('allocates by percentage when they total 100', () => {
    const r = computeAllocations(20000, 'percentage', [
      member('a', { percentage: 50 }),
      member('b', { percentage: 25 }),
      member('c', { percentage: 25 }),
    ]);
    expect(included(r).map((x) => x.allocatedCents)).toEqual([10000, 5000, 5000]);
  });

  it('handles repeating percentages with exact-cent rounding', () => {
    // 33.33 / 33.33 / 33.34 of $100 -> parts sum to exactly 10000
    const r = computeAllocations(10000, 'percentage', [
      member('a', { percentage: 33.33 }),
      member('b', { percentage: 33.33 }),
      member('c', { percentage: 33.34 }),
    ]);
    const allocs = included(r);
    expect(sumAlloc(allocs)).toBe(10000);
  });

  it('rejects percentages that do not total 100', () => {
    const r = computeAllocations(10000, 'percentage', [
      member('a', { percentage: 33.33 }),
      member('b', { percentage: 33.33 }),
      member('c', { percentage: 33.33 }),
    ]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('PERCENTAGE_MISMATCH');
  });
});

describe('split guards', () => {
  it('rejects when no participants are included', () => {
    const r = computeAllocations(10000, 'equal', [
      member('a', { isIncluded: false }),
      member('b', { isIncluded: false }),
    ]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('NO_PARTICIPANTS');
  });

  it('rejects negative amounts', () => {
    const r = computeAllocations(-500, 'equal', [member('a')]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('NEGATIVE_AMOUNT');
  });

  it('rejects non-integer cent amounts', () => {
    const r = computeAllocations(100.5, 'equal', [member('a')]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('NON_INTEGER_AMOUNT');
  });

  it('preserves member order in the output', () => {
    const r = computeAllocations(300, 'equal', [member('z'), member('y'), member('x')]);
    expect(included(r).map((a) => a.participantId)).toEqual(['z', 'y', 'x']);
  });
});
