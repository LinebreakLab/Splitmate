import { distributeByWeights } from './distribute';
import type { Allocation, SplitMember, SplitMethod, SplitResult } from './types';

const PERCENT_SCALE = 100; // hundredths of a percent; percentages allow 2 dp for the 100% check

/**
 * computeAllocations — turn an expense amount + split inputs into exact
 * per-participant cent allocations, or a typed validation error.
 *
 * Guarantees on success:
 *   - allocations has one entry per input member, in the same order
 *   - excluded members get allocatedCents = 0
 *   - the included allocations sum EXACTLY to amountCents
 *
 * Refunds are NOT handled here: pass the positive amount and split it normally;
 * the sign is applied later in balances.ts based on transactionType.
 */
export function computeAllocations(
  amountCents: number,
  method: SplitMethod,
  members: SplitMember[],
): SplitResult {
  if (!Number.isInteger(amountCents)) {
    return err('NON_INTEGER_AMOUNT', 'Amount must be a whole number of cents.');
  }
  if (amountCents < 0) {
    return err('NEGATIVE_AMOUNT', 'Amount cannot be negative. Use a refund for money coming back.');
  }

  const included = members.filter((m) => m.isIncluded);
  if (included.length === 0) {
    return err('NO_PARTICIPANTS', 'At least one participant must be included in the split.');
  }

  let includedAllocations: number[];

  switch (method) {
    case 'equal': {
      includedAllocations = distributeByWeights(amountCents, included.map(() => 1));
      break;
    }

    case 'weighted': {
      const weights = included.map((m) => m.weight ?? 0);
      if (weights.some((w) => !Number.isFinite(w) || w < 0)) {
        return err('INVALID_WEIGHT', 'Weights must be zero or positive numbers.');
      }
      if (weights.reduce((a, b) => a + b, 0) <= 0) {
        return err('INVALID_WEIGHT', 'At least one included participant needs a weight above zero.');
      }
      includedAllocations = distributeByWeights(amountCents, weights);
      break;
    }

    case 'percentage': {
      const percentages = included.map((m) => m.percentage ?? 0);
      if (percentages.some((p) => !Number.isFinite(p) || p < 0 || p > 100)) {
        return err('INVALID_PERCENTAGE', 'Each percentage must be between 0 and 100.');
      }
      // Compare in integer hundredths to avoid floating-point drift (e.g. 33.33 + 33.33 + 33.34).
      const totalHundredths = percentages.reduce((sum, p) => sum + Math.round(p * PERCENT_SCALE), 0);
      if (totalHundredths !== 100 * PERCENT_SCALE) {
        return {
          ok: false,
          error: {
            code: 'PERCENTAGE_MISMATCH',
            message: `Percentages must add up to 100%. They currently total ${(totalHundredths / PERCENT_SCALE).toFixed(2)}%.`,
            expected: 100 * PERCENT_SCALE,
            actual: totalHundredths,
          },
        };
      }
      includedAllocations = distributeByWeights(amountCents, percentages);
      break;
    }

    case 'exact': {
      const exacts = included.map((m) => m.exactCents ?? 0);
      if (exacts.some((c) => !Number.isInteger(c) || c < 0)) {
        return err('INVALID_EXACT', 'Exact amounts must be whole, non-negative cent values.');
      }
      const total = exacts.reduce((a, b) => a + b, 0);
      if (total !== amountCents) {
        return {
          ok: false,
          error: {
            code: 'EXACT_MISMATCH',
            message: `The exact amounts must add up to the expense total. They currently total ${(total / 100).toFixed(2)} of ${(amountCents / 100).toFixed(2)}.`,
            expected: amountCents,
            actual: total,
          },
        };
      }
      includedAllocations = exacts;
      break;
    }

    default: {
      // Exhaustiveness guard.
      const _never: never = method;
      return err('INVALID_WEIGHT', `Unknown split method: ${String(_never)}`);
    }
  }

  // Map included allocations back onto the full member list, in input order.
  let cursor = 0;
  const allocations: Allocation[] = members.map((m) => {
    if (!m.isIncluded) {
      return { participantId: m.participantId, isIncluded: false, allocatedCents: 0 };
    }
    return {
      participantId: m.participantId,
      isIncluded: true,
      allocatedCents: includedAllocations[cursor++],
    };
  });

  return { ok: true, allocations };
}

function err(code: import('./types').SplitErrorCode, message: string): SplitResult {
  return { ok: false, error: { code, message } };
}
