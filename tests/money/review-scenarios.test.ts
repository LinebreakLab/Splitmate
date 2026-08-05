import { describe, expect, it } from 'vitest';
import { computeAllocations } from '@/lib/money/splits';
import { computeBalances, sumNetCents } from '@/lib/money/balances';
import { computeOutstanding, suggestSettlements } from '@/lib/money/settlements';
import type { Balance, ExpenseForBalance, SplitMember } from '@/lib/money/types';

function expense(
  payer: string,
  amountCents: number,
  method: Parameters<typeof computeAllocations>[1],
  members: SplitMember[],
  transactionType: 'expense' | 'refund' = 'expense',
): ExpenseForBalance {
  const r = computeAllocations(amountCents, method, members);
  if (!r.ok) throw new Error(r.error.message);
  return { payerParticipantId: payer, amountCents, transactionType, allocations: r.allocations };
}

const m = (id: string, extra: Partial<SplitMember> = {}): SplitMember => ({
  participantId: id,
  isIncluded: true,
  ...extra,
});

describe('review: a refund with a weighted split nets correctly', () => {
  it('applies the refund with the right sign per person and stays balanced', () => {
    const people = ['P', 'A', 'B', 'C'];
    const expenses = [
      // $120 equal across all four.
      expense('P', 12000, 'equal', people.map((id) => m(id))),
      // $40 refund weighted A=1, B=1, C=2 (P excluded).
      expense(
        'P',
        4000,
        'weighted',
        [m('P', { isIncluded: false }), m('A', { weight: 1 }), m('B', { weight: 1 }), m('C', { weight: 2 })],
        'refund',
      ),
    ];
    const balances = computeBalances(people, expenses);
    const net = (id: string) => balances.find((b) => b.participantId === id)!.netCents;
    expect(net('P')).toBe(5000);
    expect(net('A')).toBe(-2000);
    expect(net('B')).toBe(-2000);
    expect(net('C')).toBe(-1000);
    expect(sumNetCents(balances)).toBe(0);
  });
});

describe('review: a partial recorded payment leaves the right remainder', () => {
  const balances: Balance[] = [
    { participantId: 'A', totalPaidCents: 0, totalShareCents: 8000, netCents: -8000 },
    { participantId: 'B', totalPaidCents: 8000, totalShareCents: 0, netCents: 8000 },
  ];

  it('reduces the outstanding debt and re-suggests only the remainder', () => {
    const outstanding = computeOutstanding(balances, [
      { fromParticipantId: 'A', toParticipantId: 'B', amountCents: 3000 },
    ]);
    const byId = Object.fromEntries(outstanding.map((o) => [o.participantId, o.outstandingCents]));
    expect(byId['A']).toBe(-5000);
    expect(byId['B']).toBe(5000);

    const suggestions = suggestSettlements(outstanding);
    expect(suggestions).toEqual([
      { fromParticipantId: 'A', toParticipantId: 'B', amountCents: 5000 },
    ]);
  });

  it('is fully settled once the remainder is also recorded', () => {
    const outstanding = computeOutstanding(balances, [
      { fromParticipantId: 'A', toParticipantId: 'B', amountCents: 3000 },
      { fromParticipantId: 'A', toParticipantId: 'B', amountCents: 5000 },
    ]);
    expect(suggestSettlements(outstanding)).toEqual([]);
  });
});
