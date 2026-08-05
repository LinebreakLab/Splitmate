import { describe, expect, it } from 'vitest';
import { distributeByWeights } from '@/lib/money/distribute';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('distributeByWeights — currency rounding', () => {
  it('splits an evenly divisible amount cleanly', () => {
    expect(distributeByWeights(30000, [1, 1, 1, 1, 1, 1, 1, 1])).toEqual(
      Array(8).fill(3750),
    );
  });

  it('gives leftover cents to the earliest members (largest-remainder, tie by order)', () => {
    // $100.00 / 3 -> 33.34, 33.33, 33.33
    expect(distributeByWeights(10000, [1, 1, 1])).toEqual([3334, 3333, 3333]);
  });

  it('handles the $128.89 / 10 rounding case from the brief', () => {
    const parts = distributeByWeights(12889, Array(10).fill(1));
    expect(parts).toEqual([1289, 1289, 1289, 1289, 1289, 1289, 1289, 1289, 1289, 1288]);
    expect(sum(parts)).toBe(12889);
  });

  it('handles fractional weights exactly (no floating-point drift)', () => {
    // $180.00 with weights 1,1,1,0.5,1,0.5,1,1,0.5 (total 7.5)
    const parts = distributeByWeights(18000, [1, 1, 1, 0.5, 1, 0.5, 1, 1, 0.5]);
    expect(parts).toEqual([2400, 2400, 2400, 1200, 2400, 1200, 2400, 2400, 1200]);
    expect(sum(parts)).toBe(18000);
  });

  it('never loses or invents a cent, for a wide range of inputs (property test)', () => {
    let seed = 987654321;
    const rand = () => {
      // deterministic LCG so failures reproduce
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let t = 0; t < 5000; t++) {
      const amount = Math.floor(rand() * 5_000_00); // up to $5,000
      const n = 1 + Math.floor(rand() * 12);
      const weights = Array.from({ length: n }, () => Math.floor(rand() * 5) + 1);
      const parts = distributeByWeights(amount, weights);
      expect(sum(parts)).toBe(amount);
      expect(parts.every((p) => p >= 0)).toBe(true);
    }
  });

  it('is deterministic: same inputs give the same result', () => {
    const a = distributeByWeights(10001, [1, 1, 1, 1, 1, 1, 1]);
    const b = distributeByWeights(10001, [1, 1, 1, 1, 1, 1, 1]);
    expect(a).toEqual(b);
  });

  it('handles a zero-dollar amount', () => {
    expect(distributeByWeights(0, [1, 1, 1])).toEqual([0, 0, 0]);
  });

  it('throws on all-zero weights and negative amounts', () => {
    expect(() => distributeByWeights(100, [0, 0])).toThrow();
    expect(() => distributeByWeights(-1, [1])).toThrow();
  });
});
