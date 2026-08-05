'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

export type SettlementResult = { ok: true } | { ok: false; error: string };

const recordSchema = z.object({
  eventId: z.string().uuid(),
  fromParticipantId: z.string().uuid(),
  toParticipantId: z.string().uuid(),
  amountCents: z.number().int().positive('Amount must be greater than zero.'),
});

/**
 * Record a payment that has actually been made. This does not touch any expense
 * history — it simply shifts the outstanding balances (see computeOutstanding).
 */
export async function recordSettlement(raw: unknown): Promise<SettlementResult> {
  const parsed = recordSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.flatten().formErrors[0] ?? 'Please check the payment details.' };
  }
  const { eventId, fromParticipantId, toParticipantId, amountCents } = parsed.data;
  if (fromParticipantId === toParticipantId) {
    return { ok: false, error: 'A payment needs two different people.' };
  }

  const supabase = await createClient();

  // Both people must be participants of this event.
  const { data: eventParticipants } = await supabase
    .from('participants')
    .select('id')
    .eq('event_id', eventId);
  const validIds = new Set((eventParticipants ?? []).map((p) => p.id));
  if (!validIds.has(fromParticipantId) || !validIds.has(toParticipantId)) {
    return { ok: false, error: 'Both people must be participants of this event.' };
  }

  const { error } = await supabase.from('settlements').insert({
    event_id: eventId,
    from_participant_id: fromParticipantId,
    to_participant_id: toParticipantId,
    amount_cents: amountCents,
    status: 'paid',
    marked_paid_at: new Date().toISOString(),
  });
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/events/${eventId}`, 'layout');
  return { ok: true };
}

/** Undo a recorded payment. The outstanding balances revert automatically. */
export async function deleteSettlement(eventId: string, settlementId: string): Promise<SettlementResult> {
  const supabase = await createClient();
  const { error } = await supabase.from('settlements').delete().eq('id', settlementId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/events/${eventId}`, 'layout');
  return { ok: true };
}
