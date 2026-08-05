/**
 * Shared types for the SplitMate money engine.
 *
 * The whole engine works in integer cents. No value in here is ever a
 * fractional dollar, and no calculation uses floating-point arithmetic on money
 * (rounding is done with BigInt in distribute.ts).
 */

export type SplitMethod = 'equal' | 'weighted' | 'exact' | 'percentage';
export type TransactionType = 'expense' | 'refund';

/** One participant's input for a single expense's split. */
export interface SplitMember {
  participantId: string;
  isIncluded: boolean;
  /** weighted method: relative weight (>= 0). */
  weight?: number;
  /** exact method: exact cents allocated to this participant (>= 0, integer). */
  exactCents?: number;
  /** percentage method: percent of the total (0–100). */
  percentage?: number;
}

/** Computed allocation for one participant. Excluded participants get 0. */
export interface Allocation {
  participantId: string;
  isIncluded: boolean;
  allocatedCents: number;
}

export type SplitErrorCode =
  | 'NON_INTEGER_AMOUNT'
  | 'NEGATIVE_AMOUNT'
  | 'NO_PARTICIPANTS'
  | 'INVALID_WEIGHT'
  | 'INVALID_EXACT'
  | 'EXACT_MISMATCH'
  | 'INVALID_PERCENTAGE'
  | 'PERCENTAGE_MISMATCH';

export interface SplitError {
  code: SplitErrorCode;
  message: string;
  /** For mismatch errors: what was expected vs. what the inputs summed to (in cents or hundredths of a percent). */
  expected?: number;
  actual?: number;
}

export type SplitResult =
  | { ok: true; allocations: Allocation[] }
  | { ok: false; error: SplitError };

/** An expense reduced to just what balance calculation needs. */
export interface ExpenseForBalance {
  payerParticipantId: string;
  amountCents: number;
  transactionType: TransactionType;
  allocations: { participantId: string; allocatedCents: number }[];
}

export interface Balance {
  participantId: string;
  totalPaidCents: number;
  totalShareCents: number;
  netCents: number; // positive = should receive, negative = owes
}

/** A payment that has actually been recorded as made. */
export interface RecordedPayment {
  fromParticipantId: string;
  toParticipantId: string;
  amountCents: number;
}

/** A suggested transfer produced by the settlement algorithm. */
export interface SuggestedPayment {
  fromParticipantId: string;
  toParticipantId: string;
  amountCents: number;
}
