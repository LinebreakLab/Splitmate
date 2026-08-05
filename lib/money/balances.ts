import type { Balance, ExpenseForBalance } from './types';

/**
 * computeBalances — for each participant, sum what they paid and what they
 * were allocated across every expense, and return their net position.
 *
 *   totalPaid  = sum of expense amounts where they are the payer
 *   totalShare = sum of their allocated amounts across all splits
 *   net        = totalPaid - totalShare
 *
 * Refunds are money coming back, so a 'refund' expense contributes with a
 * negative sign to both the payer's paid total and each sharer's share.
 *
 * Because every expense's allocations sum exactly to its amount, the returned
 * net values sum to exactly 0 (see sumNetCents).
 */
export function computeBalances(
  participantIds: string[],
  expenses: ExpenseForBalance[],
): Balance[] {
  const paid = new Map<string, number>();
  const share = new Map<string, number>();
  for (const id of participantIds) {
    paid.set(id, 0);
    share.set(id, 0);
  }

  const bump = (map: Map<string, number>, id: string, delta: number) => {
    // Participants not in the provided list are still counted defensively.
    map.set(id, (map.get(id) ?? 0) + delta);
  };

  for (const expense of expenses) {
    const sign = expense.transactionType === 'refund' ? -1 : 1;
    bump(paid, expense.payerParticipantId, sign * expense.amountCents);
    for (const alloc of expense.allocations) {
      if (alloc.allocatedCents === 0) continue;
      bump(share, alloc.participantId, sign * alloc.allocatedCents);
    }
  }

  // Preserve input order; include any ids that only appeared inside expenses.
  const ids = new Set(participantIds);
  for (const id of paid.keys()) ids.add(id);
  for (const id of share.keys()) ids.add(id);

  const ordered = [
    ...participantIds,
    ...[...ids].filter((id) => !participantIds.includes(id)),
  ];

  return ordered.map((id) => {
    const totalPaidCents = paid.get(id) ?? 0;
    const totalShareCents = share.get(id) ?? 0;
    return {
      participantId: id,
      totalPaidCents,
      totalShareCents,
      netCents: totalPaidCents - totalShareCents,
    };
  });
}

/** Sum of net balances. Should be exactly 0 for any consistent set of expenses. */
export function sumNetCents(balances: Balance[]): number {
  return balances.reduce((total, b) => total + b.netCents, 0);
}
