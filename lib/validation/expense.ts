import { z } from 'zod';
import { computeAllocations } from '@/lib/money';
import type { SplitMember, SplitResult } from '@/lib/money';

/**
 * Shared expense validation. The same schema runs in the browser (live form
 * validation) and on the server (before any write), so the client can never
 * push through a split the server would reject.
 *
 * Shape validation is done with zod; the cross-field money rules (allocations
 * sum to the total, percentages total 100, etc.) are checked by re-running the
 * money engine in validateExpenseInput below.
 */

export const splitMethodSchema = z.enum(['equal', 'weighted', 'exact', 'percentage']);
export const transactionTypeSchema = z.enum(['expense', 'refund']);

export const splitMemberSchema = z.object({
  participantId: z.string().uuid(),
  isIncluded: z.boolean(),
  weight: z.number().min(0).max(1_000_000).optional(),
  exactCents: z.number().int().min(0).optional(),
  percentage: z.number().min(0).max(100).optional(),
});

export const expenseInputSchema = z.object({
  eventId: z.string().uuid(),
  categoryId: z.string().uuid().nullable().optional(),
  description: z.string().trim().min(1, 'Give the expense a description.').max(200),
  amountCents: z
    .number()
    .int('Amount must be a whole number of cents.')
    .min(0, 'Amount cannot be negative.')
    .max(100_000_000_00, 'That amount looks too large — please check it.'),
  transactionType: transactionTypeSchema.default('expense'),
  paidByParticipantId: z.string().uuid(),
  splitMethod: splitMethodSchema,
  expenseDate: z.string().date().nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  receiptUrl: z.string().url().nullable().optional(),
  members: z.array(splitMemberSchema).min(1, 'Add at least one participant.'),
});

export type ExpenseInput = z.infer<typeof expenseInputSchema>;

/**
 * Full validation: schema shape + the money engine's semantic checks.
 * On success, returns the computed allocations ready to persist.
 */
export function validateExpenseInput(
  raw: unknown,
):
  | { ok: true; input: ExpenseInput; split: Extract<SplitResult, { ok: true }> }
  | { ok: false; formError?: string; fieldErrors?: Record<string, string[]>; splitError?: string } {
  const parsed = expenseInputSchema.safeParse(raw);
  if (!parsed.success) {
    const flat = parsed.error.flatten();
    return {
      ok: false,
      formError: flat.formErrors[0],
      fieldErrors: flat.fieldErrors as Record<string, string[]>,
    };
  }

  const input = parsed.data;
  const members: SplitMember[] = input.members.map((m) => ({
    participantId: m.participantId,
    isIncluded: m.isIncluded,
    weight: m.weight,
    exactCents: m.exactCents,
    percentage: m.percentage,
  }));

  const split = computeAllocations(input.amountCents, input.splitMethod, members);
  if (!split.ok) {
    return { ok: false, splitError: split.error.message };
  }

  return { ok: true, input, split };
}
