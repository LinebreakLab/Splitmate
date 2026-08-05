import { describe, expect, it } from 'vitest';
import { computeAllocations } from '@/lib/money/splits';
import { computeBalances, sumNetCents } from '@/lib/money/balances';
import type { ExpenseForBalance, SplitMember } from '@/lib/money/types';

// Canonical participant order (matches the seed's creation order).
const PEOPLE = ['Hieu', 'Daniel', 'Karen', 'Diana', 'Michael', 'Sophie', 'James', 'Linh', 'Anh', 'Tom'];

/** Build a split, asserting it succeeded, and return an ExpenseForBalance. */
function expense(
  payer: string,
  amountCents: number,
  method: Parameters<typeof computeAllocations>[1],
  members: SplitMember[],
  transactionType: 'expense' | 'refund' = 'expense',
): ExpenseForBalance {
  const r = computeAllocations(amountCents, method, members);
  if (!r.ok) throw new Error(`split failed: ${r.error.message}`);
  return {
    payerParticipantId: payer,
    amountCents,
    transactionType,
    allocations: r.allocations,
  };
}

/** Members in canonical order; `include` lists who shares, `weights` optional. */
function members(
  include: string[],
  weights?: Record<string, number>,
): SplitMember[] {
  return PEOPLE.map((id) => ({
    participantId: id,
    isIncluded: include.includes(id),
    weight: weights?.[id],
  }));
}

function net(balances: ReturnType<typeof computeBalances>, id: string) {
  return balances.find((b) => b.participantId === id)!.netCents;
}

describe('computeBalances — basics', () => {
  it('credits the payer and charges each sharer', () => {
    // Hieu pays $300, shared equally by 3 (incl. Hieu) -> each share 100.
    const e = expense('Hieu', 30000, 'equal', [
      { participantId: 'Hieu', isIncluded: true },
      { participantId: 'B', isIncluded: true },
      { participantId: 'C', isIncluded: true },
    ]);
    const balances = computeBalances(['Hieu', 'B', 'C'], [e]);
    expect(net(balances, 'Hieu')).toBe(30000 - 10000); // +20000
    expect(net(balances, 'B')).toBe(-10000);
    expect(net(balances, 'C')).toBe(-10000);
    expect(sumNetCents(balances)).toBe(0);
  });

  it('handles a payer who is not in the split (pays for others only)', () => {
    const e = expense('Hieu', 9000, 'equal', [
      { participantId: 'Hieu', isIncluded: false },
      { participantId: 'B', isIncluded: true },
      { participantId: 'C', isIncluded: true },
      { participantId: 'D', isIncluded: true },
    ]);
    const balances = computeBalances(['Hieu', 'B', 'C', 'D'], [e]);
    expect(net(balances, 'Hieu')).toBe(9000); // paid all, shares none
    expect(net(balances, 'B')).toBe(-3000);
    expect(sumNetCents(balances)).toBe(0);
  });

  it('treats a refund as money coming back (negative sign)', () => {
    // Daniel receives a $30 refund, credited equally across 3.
    const refund = expense(
      'Daniel',
      3000,
      'equal',
      [
        { participantId: 'Daniel', isIncluded: true },
        { participantId: 'B', isIncluded: true },
        { participantId: 'C', isIncluded: true },
      ],
      'refund',
    );
    const balances = computeBalances(['Daniel', 'B', 'C'], [refund]);
    // Daniel "paid" -3000 and "shares" -1000 -> net -2000 (he should give 2000 back to the group)
    expect(net(balances, 'Daniel')).toBe(-2000);
    expect(net(balances, 'B')).toBe(1000);
    expect(net(balances, 'C')).toBe(1000);
    expect(sumNetCents(balances)).toBe(0);
  });
});

describe('computeBalances — full "August Getaway 2026" seed replication', () => {
  const expenses: ExpenseForBalance[] = [
    expense('Hieu', 30000, 'equal', members(['Hieu', 'Daniel', 'Karen', 'Diana', 'Michael', 'Sophie', 'James', 'Anh'])),
    expense('Karen', 12889, 'equal', members(PEOPLE)),
    expense('Daniel', 18000, 'weighted', members(
      ['Hieu', 'Daniel', 'Karen', 'Diana', 'Michael', 'Sophie', 'James', 'Anh', 'Tom'],
      { Hieu: 1, Daniel: 1, Karen: 1, Diana: 0.5, Michael: 1, Sophie: 0.5, James: 1, Anh: 1, Tom: 0.5 },
    )),
    expense('Diana', 5430, 'equal', members(PEOPLE)),
    expense('Michael', 9600, 'equal', members(['Daniel', 'Karen', 'Michael', 'Linh', 'Anh', 'Tom'])),
    expense('Daniel', 3000, 'equal', members(PEOPLE), 'refund'),
  ];

  const balances = computeBalances(PEOPLE, expenses);

  it('reproduces the exact net balances verified in the database', () => {
    const expected: Record<string, number> = {
      Hieu: 22318, Daniel: 5718, Karen: 3607, Michael: 318, Diana: -1052,
      Linh: -3132, Tom: -4331, Sophie: -6482, James: -7682, Anh: -9282,
    };
    for (const id of PEOPLE) {
      expect(net(balances, id)).toBe(expected[id]);
    }
  });

  it('nets sum to exactly zero', () => {
    expect(sumNetCents(balances)).toBe(0);
  });
});

describe('computeBalances — editing an existing expense', () => {
  it('recomputes balances when an expense changes, still summing to zero', () => {
    const before = [
      expense('Hieu', 30000, 'equal', members(['Hieu', 'Daniel', 'Karen', 'Diana', 'Michael', 'Sophie', 'James', 'Anh'])),
    ];
    const balancesBefore = computeBalances(PEOPLE, before);
    expect(net(balancesBefore, 'Linh')).toBe(0); // Linh wasn't in the BBQ

    // Edit: now the BBQ is shared by everyone (10) at $300 -> 3000 each.
    const after = [expense('Hieu', 30000, 'equal', members(PEOPLE))];
    const balancesAfter = computeBalances(PEOPLE, after);
    expect(net(balancesAfter, 'Linh')).toBe(-3000); // now Linh owes a share
    expect(net(balancesAfter, 'Hieu')).toBe(30000 - 3000); // +27000
    expect(sumNetCents(balancesAfter)).toBe(0);
    expect(balancesAfter).not.toEqual(balancesBefore);
  });
});
