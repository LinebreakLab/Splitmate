'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { saveExpense } from './expenses';

export type ShoppingResult = { ok: true } | { ok: false; error: string };

const addSchema = z.object({
  eventId: z.string().uuid(),
  name: z.string().trim().min(1, 'Enter an item name.').max(120),
  categoryId: z.string().uuid().nullable().optional(),
  estimatedCents: z.number().int().min(0).nullable().optional(),
  responsibleParticipantId: z.string().uuid().nullable().optional(),
});

export async function addShoppingItem(raw: unknown): Promise<ShoppingResult> {
  const parsed = addSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.flatten().formErrors[0] ?? 'Please check the item.' };
  }
  const { eventId, name, categoryId, estimatedCents, responsibleParticipantId } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from('shopping_items').insert({
    event_id: eventId,
    name,
    shopping_category_id: categoryId ?? null,
    estimated_cents: estimatedCents ?? null,
    responsible_participant_id: responsibleParticipantId ?? null,
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/events/${eventId}`, 'layout');
  return { ok: true };
}

const updateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  shopping_category_id: z.string().uuid().nullable().optional(),
  estimated_cents: z.number().int().min(0).nullable().optional(),
  actual_cents: z.number().int().min(0).nullable().optional(),
  responsible_participant_id: z.string().uuid().nullable().optional(),
});

export async function updateShoppingItem(
  eventId: string,
  itemId: string,
  patch: z.infer<typeof updateSchema>,
): Promise<ShoppingResult> {
  const parsed = updateSchema.safeParse(patch);
  if (!parsed.success) return { ok: false, error: 'Please check the item details.' };
  const supabase = await createClient();
  const { error } = await supabase.from('shopping_items').update(parsed.data).eq('id', itemId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/events/${eventId}`, 'layout');
  return { ok: true };
}

export async function toggleShoppingItem(
  eventId: string,
  itemId: string,
  isPurchased: boolean,
): Promise<ShoppingResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from('shopping_items')
    .update({ is_purchased: isPurchased })
    .eq('id', itemId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/events/${eventId}`, 'layout');
  return { ok: true };
}

export async function deleteShoppingItem(eventId: string, itemId: string): Promise<ShoppingResult> {
  const supabase = await createClient();
  const { error } = await supabase.from('shopping_items').delete().eq('id', itemId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/events/${eventId}`, 'layout');
  return { ok: true };
}

const convertSchema = z.object({
  eventId: z.string().uuid(),
  itemId: z.string().uuid(),
  paidByParticipantId: z.string().uuid(),
  amountCents: z.number().int().positive('Enter what it actually cost.'),
  categoryId: z.string().uuid().nullable().optional(),
});

/**
 * Turn a purchased shopping item into an expense, split equally across all
 * active participants, and link the two so it isn't converted twice.
 */
export async function convertItemToExpense(raw: unknown): Promise<ShoppingResult> {
  const parsed = convertSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.flatten().formErrors[0] ?? 'Please check the details.' };
  }
  const { eventId, itemId, paidByParticipantId, amountCents, categoryId } = parsed.data;

  const supabase = await createClient();

  const { data: item } = await supabase
    .from('shopping_items')
    .select('id, name, converted_expense_id')
    .eq('id', itemId)
    .maybeSingle();
  if (!item) return { ok: false, error: 'That item no longer exists.' };
  if (item.converted_expense_id) {
    return { ok: false, error: 'This item has already been added as an expense.' };
  }

  const { data: activeParticipants } = await supabase
    .from('participants')
    .select('id')
    .eq('event_id', eventId)
    .eq('is_active', true);
  const members = (activeParticipants ?? []).map((p) => ({
    participantId: p.id,
    isIncluded: true,
  }));
  if (members.length === 0) return { ok: false, error: 'Add participants before converting.' };

  const saved = await saveExpense({
    eventId,
    categoryId: categoryId ?? null,
    description: item.name,
    amountCents,
    transactionType: 'expense',
    paidByParticipantId,
    splitMethod: 'equal',
    expenseDate: new Date().toISOString().slice(0, 10),
    notes: 'Added from shopping list',
    members,
  });
  if (!saved.ok) return { ok: false, error: saved.error };

  const { error } = await supabase
    .from('shopping_items')
    .update({
      is_purchased: true,
      actual_cents: amountCents,
      converted_expense_id: saved.expenseId,
    })
    .eq('id', itemId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/events/${eventId}`, 'layout');
  return { ok: true };
}
