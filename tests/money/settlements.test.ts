import { describe, expect, it } from 'vitest';
import {
  computeOutstanding,
  suggestSettlements,
  suggestSettlementsFromBalances,
  type Outstanding,
} from '@/lib/money/settlements';
import type { Balance, RecordedPayment } from '@/lib/money/types';

const outstanding = (entries: [string, number][]): Outstanding[] =>
  entries.map(([participantId, outstandingCents]) => ({ participantId, outstandingCents }));

describe('suggestSettlements — the worked example from the brief', () => {
  it('produces the exact expected transfers', () => {
    // Daniel owes $80, Hieu owes $20, Karen +$60, Diana +$40
    const payments = suggestSettlements(
      outstanding([
        ['Daniel', -8000],
        ['Hieu', -2000],
        ['Karen', 6000],
        ['Diana', 4000],
      ]),
    );
    expect(payments).toEqual([
      { fromParticipantId: 'Daniel', toParticipantId: 'Karen', amountCents: 6000 },
      { fromParticipantId: 'Daniel', toParticipantId: 'Diana', amountCents: 2000 },
      { fromParticipantId: 'Hieu', toParticipantId: 'Diana', amountCents: 2000 },
    ]);
  });
});

describe('suggestSettlements — general properties', () => {
  it('returns nothing for a fully settled group', () => {
    expect(suggestSettlements(outstanding([['A', 0], ['B', 0], ['C', 0]]))).toEqual([]);
  });

  it('settles a simple two-person debt', () => {
    expect(suggestSettlements(outstanding([['A', -5000], ['B', 5000]]))).toEqual([
      { fromParticipantId: 'A', toParticipantId: 'B', amountCents: 5000 },
    ]);
  });

  it('handles multiple creditors and debtors and conserves money', () => {
    const balances: [string, number][] = [
      ['A', -12345],
      ['B', -6655],
      ['C', 9000],
      ['D', 4000],
      ['E', 6000],
    ];
    const payments = suggestSettlements(outstanding(balances));

    // Total moved equals total debt equals total credit.
    const totalOwed = balances.filter(([, v]) => v < 0).reduce((s, [, v]) => s - v, 0);
    const moved = payments.reduce((s, p) => s + p.amountCents, 0);
    expect(moved).toBe(totalOwed);

    // Applying the payments zeroes everyone out.
    const final = new Map(balances.map(([id, v]) => [id, v]));
    for (const p of payments) {
      final.set(p.fromParticipantId, final.get(p.fromParticipantId)! + p.amountCents);
      final.set(p.toParticipantId, final.get(p.toParticipantId)! - p.amountCents);
    }
    for (const v of final.values()) expect(v).toBe(0);

    // Never more than n-1 transfers.
    expect(payments.length).toBeLessThanOrEqual(balances.length - 1);
  });
});

describe('computeOutstanding — recording completed settlements', () => {
  const balances: Balance[] = [
    { participantId: 'Daniel', totalPaidCents: 0, totalShareCents: 8000, netCents: -8000 },
    { participantId: 'Hieu', totalPaidCents: 0, totalShareCents: 2000, netCents: -2000 },
    { participantId: 'Karen', totalPaidCents: 6000, totalShareCents: 0, netCents: 6000 },
    { participantId: 'Diana', totalPaidCents: 4000, totalShareCents: 0, netCents: 4000 },
  ];

  it('shifts remaining balances when a payment is recorded, without touching history', () => {
    const recorded: RecordedPayment[] = [
      { fromParticipantId: 'Daniel', toParticipantId: 'Karen', amountCents: 6000 },
    ];
    const remaining = computeOutstanding(balances, recorded);
    const byId = Object.fromEntries(remaining.map((o) => [o.participantId, o.outstandingCents]));
    expect(byId['Daniel']).toBe(-2000); // owed 8000, paid 6000
    expect(byId['Karen']).toBe(0); // fully received
    expect(byId['Hieu']).toBe(-2000);
    expect(byId['Diana']).toBe(4000);
  });

  it('does not re-suggest a payment that has already been made', () => {
    // First, the suggestions with nothing recorded.
    const initial = suggestSettlementsFromBalances(balances, []);
    expect(initial).toContainEqual({
      fromParticipantId: 'Daniel',
      toParticipantId: 'Karen',
      amountCents: 6000,
    });

    // Record that exact payment, then re-suggest over what's left.
    const recorded: RecordedPayment[] = [
      { fromParticipantId: 'Daniel', toParticipantId: 'Karen', amountCents: 6000 },
    ];
    const after = suggestSettlementsFromBalances(balances, recorded);

    // The completed Daniel->Karen 6000 must not appear again.
    expect(after).not.toContainEqual({
      fromParticipantId: 'Daniel',
      toParticipantId: 'Karen',
      amountCents: 6000,
    });
    // Karen is done; no suggestion should involve her as a creditor anymore.
    expect(after.every((p) => p.toParticipantId !== 'Karen')).toBe(true);

    // Remaining suggestions still fully settle the group.
    const remaining = computeOutstanding(balances, recorded);
    const totalRemainingDebt = remaining
      .filter((o) => o.outstandingCents < 0)
      .reduce((s, o) => s - o.outstandingCents, 0);
    expect(after.reduce((s, p) => s + p.amountCents, 0)).toBe(totalRemainingDebt);
  });

  it('reports an empty list once everyone has been paid off', () => {
    const recorded: RecordedPayment[] = [
      { fromParticipantId: 'Daniel', toParticipantId: 'Karen', amountCents: 6000 },
      { fromParticipantId: 'Daniel', toParticipantId: 'Diana', amountCents: 2000 },
      { fromParticipantId: 'Hieu', toParticipantId: 'Diana', amountCents: 2000 },
    ];
    expect(suggestSettlementsFromBalances(balances, recorded)).toEqual([]);
  });
});
