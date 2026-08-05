'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { validateExpenseInput } from '@/lib/validation/expense';

export type ExpenseActionResult = { ok: true; expenseId: string } | { ok: false; error: string };

/**
 * Create or update an expense and its splits.
 * The allocations are recomputed server-side from the raw inputs, so whatever
 * the client sends, the stored numbers come from the trusted money engine.
 */
export async function saveExpense(
  raw: unknown,
  expenseId?: string,
): Promise<ExpenseActionResult> {
  const validated = validateExpenseInput(raw);
  if (!validated.ok) {
    return {
      ok: false,
      error: validated.splitError ?? validated.formError ?? 'Please check the expense details.',
    };
  }
  const { input, split } = validated;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Please sign in first.' };

  // Integrity guard: the payer and everyone in the split must be participants of
  // THIS event. RLS authorises the write, but doesn't stop a crafted request
  // from referencing a participant belonging to a different event.
  const { data: eventParticipants } = await supabase
    .from('participants')
    .select('id')
    .eq('event_id', input.eventId);
  const validIds = new Set((eventParticipants ?? []).map((p) => p.id));
  if (!validIds.has(input.paidByParticipantId)) {
    return { ok: false, error: 'The payer must be a participant of this event.' };
  }
  if (!input.members.every((m) => validIds.has(m.participantId))) {
    return { ok: false, error: 'Every person in the split must belong to this event.' };
  }

  // Upsert the expense row. RLS enforces that only owners/editors can write.
  let savedId = expenseId;
  const expenseRow = {
    event_id: input.eventId,
    category_id: input.categoryId ?? null,
    description: input.description,
    amount_cents: input.amountCents,
    transaction_type: input.transactionType,
    paid_by_participant_id: input.paidByParticipantId,
    split_method: input.splitMethod,
    expense_date: input.expenseDate ?? null,
    notes: input.notes ?? null,
    receipt_url: input.receiptUrl ?? null,
  };

  if (savedId) {
    const { error } = await supabase.from('expenses').update(expenseRow).eq('id', savedId);
    if (error) return { ok: false, error: error.message };
  } else {
    const { data, error } = await supabase
      .from('expenses')
      .insert({ ...expenseRow, created_by: user.id })
      .select('id')
      .single();
    if (error || !data) return { ok: false, error: error?.message ?? 'Could not save the expense.' };
    savedId = data.id;
  }

  // Replace the splits. Allocations come from the engine; raw inputs are stored
  // so the form can be re-opened and edited later.
  const allocationByParticipant = new Map(split.allocations.map((a) => [a.participantId, a]));
  const rows = input.members.map((m) => {
    const alloc = allocationByParticipant.get(m.participantId);
    return {
      expense_id: savedId!,
      participant_id: m.participantId,
      is_included: m.isIncluded,
      weight: input.splitMethod === 'weighted' ? (m.weight ?? null) : null,
      exact_cents: input.splitMethod === 'exact' ? (m.exactCents ?? null) : null,
      percentage: input.splitMethod === 'percentage' ? (m.percentage ?? null) : null,
      allocated_cents: alloc?.allocatedCents ?? 0,
    };
  });

  // Upsert then prune, rather than delete-then-insert: the expense is never left
  // without its splits, even if a write fails partway. The unique
  // (expense_id, participant_id) constraint makes the upsert deterministic.
  const { error: upsertError } = await supabase
    .from('expense_splits')
    .upsert(rows, { onConflict: 'expense_id,participant_id' });
  if (upsertError) return { ok: false, error: upsertError.message };

  const keepIds = input.members.map((m) => m.participantId);
  const { error: pruneError } = await supabase
    .from('expense_splits')
    .delete()
    .eq('expense_id', savedId!)
    .not('participant_id', 'in', `(${keepIds.join(',')})`);
  if (pruneError) return { ok: false, error: pruneError.message };

  revalidatePath(`/events/${input.eventId}`, 'layout');
  return { ok: true, expenseId: savedId! };
}

export async function deleteExpense(eventId: string, expenseId: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.from('expenses').delete().eq('id', expenseId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/events/${eventId}`, 'layout');
  return { ok: true };
}
