import type { Balance, RecordedPayment, SuggestedPayment } from './types';

export interface Outstanding {
  participantId: string;
  outstandingCents: number; // positive = still owed to them, negative = still owes
}

/**
 * computeOutstanding — start from expense-derived net balances and apply the
 * payments that have actually been recorded, giving each participant's
 * remaining position.
 *
 * A recorded payment of m from F to T means F has handed over m and T has
 * received it, so F's position moves up by m (owes less) and T's moves down by
 * m (is owed less):
 *     outstanding[F] = net[F] + m
 *     outstanding[T] = net[T] - m
 *
 * Historical expenses are never touched; only the remaining balance shifts.
 */
export function computeOutstanding(
  balances: Balance[],
  recordedPayments: RecordedPayment[],
): Outstanding[] {
  const map = new Map<string, number>();
  const order: string[] = [];
  for (const b of balances) {
    map.set(b.participantId, b.netCents);
    order.push(b.participantId);
  }

  for (const p of recordedPayments) {
    map.set(p.fromParticipantId, (map.get(p.fromParticipantId) ?? 0) + p.amountCents);
    map.set(p.toParticipantId, (map.get(p.toParticipantId) ?? 0) - p.amountCents);
    if (!order.includes(p.fromParticipantId)) order.push(p.fromParticipantId);
    if (!order.includes(p.toParticipantId)) order.push(p.toParticipantId);
  }

  return order.map((id) => ({ participantId: id, outstandingCents: map.get(id) ?? 0 }));
}

/**
 * suggestSettlements — greedy debtor/creditor matching.
 *
 *   1. Debtors are those with a negative outstanding balance, creditors positive.
 *   2. Repeatedly match the largest debtor against the largest creditor.
 *   3. Each transfer is the smaller of the remaining debt and remaining credit.
 *   4. Reduce both and continue until everyone is settled.
 *
 * Works entirely in integer cents. Ties are broken by the participant's position
 * in the input array so the output is deterministic. A fully settled group
 * (all zeros) yields an empty list.
 *
 * Note: this is the classic greedy heuristic requested in the brief. It produces
 * a concise transfer list (never more than n-1 transfers); it does not attempt
 * the NP-hard absolute minimum.
 */
export function suggestSettlements(outstanding: Outstanding[]): SuggestedPayment[] {
  const debtors: { id: string; amount: number; order: number }[] = [];
  const creditors: { id: string; amount: number; order: number }[] = [];

  outstanding.forEach((o, index) => {
    if (o.outstandingCents < 0) {
      debtors.push({ id: o.participantId, amount: -o.outstandingCents, order: index });
    } else if (o.outstandingCents > 0) {
      creditors.push({ id: o.participantId, amount: o.outstandingCents, order: index });
    }
  });

  const byAmountDesc = (
    a: { amount: number; order: number },
    b: { amount: number; order: number },
  ) => (b.amount !== a.amount ? b.amount - a.amount : a.order - b.order);

  debtors.sort(byAmountDesc);
  creditors.sort(byAmountDesc);

  const payments: SuggestedPayment[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transfer = Math.min(debtor.amount, creditor.amount);

    if (transfer > 0) {
      payments.push({
        fromParticipantId: debtor.id,
        toParticipantId: creditor.id,
        amountCents: transfer,
      });
    }

    debtor.amount -= transfer;
    creditor.amount -= transfer;
    if (debtor.amount === 0) i++;
    if (creditor.amount === 0) j++;
  }

  return payments;
}

/**
 * Convenience: go straight from balances + recorded payments to suggested
 * transfers over what's still outstanding.
 */
export function suggestSettlementsFromBalances(
  balances: Balance[],
  recordedPayments: RecordedPayment[] = [],
): SuggestedPayment[] {
  return suggestSettlements(computeOutstanding(balances, recordedPayments));
}
