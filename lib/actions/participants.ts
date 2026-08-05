'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

export type ParticipantResult = { ok: true } | { ok: false; error: string };

const addSchema = z.object({
  eventId: z.string().uuid(),
  displayName: z.string().trim().min(1, 'Enter a name.').max(80),
  email: z.string().trim().email().optional().or(z.literal('')),
  accessRole: z.enum(['owner', 'editor', 'viewer']).default('editor'),
});

export async function addParticipant(raw: unknown): Promise<ParticipantResult> {
  const parsed = addSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.flatten().formErrors[0] ?? 'Please check the details.' };
  }
  const { eventId, displayName, email, accessRole } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from('participants').insert({
    event_id: eventId,
    display_name: displayName,
    email: email || null,
    access_role: accessRole,
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/events/${eventId}`, 'layout');
  return { ok: true };
}

export async function renameParticipant(
  eventId: string,
  participantId: string,
  displayName: string,
): Promise<ParticipantResult> {
  const name = displayName.trim();
  if (!name) return { ok: false, error: 'Name cannot be empty.' };
  const supabase = await createClient();
  const { error } = await supabase
    .from('participants')
    .update({ display_name: name })
    .eq('id', participantId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/events/${eventId}`, 'layout');
  return { ok: true };
}

export async function setParticipantActive(
  eventId: string,
  participantId: string,
  isActive: boolean,
): Promise<ParticipantResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from('participants')
    .update({ is_active: isActive })
    .eq('id', participantId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/events/${eventId}`, 'layout');
  return { ok: true };
}

/**
 * Hard-delete a participant. The database blocks this if they're attached to any
 * expense or settlement (a trigger), so the friendly message is surfaced here.
 */
export async function deleteParticipant(
  eventId: string,
  participantId: string,
): Promise<ParticipantResult> {
  const supabase = await createClient();
  const { error } = await supabase.from('participants').delete().eq('id', participantId);
  if (error) {
    return {
      ok: false,
      error:
        'This person is part of existing expenses, so they can\u2019t be removed. Deactivate them instead to keep the history intact.',
    };
  }
  revalidatePath(`/events/${eventId}`, 'layout');
  return { ok: true };
}
