'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const DEFAULT_CATEGORIES = [
  'BBQ',
  'Hotpot',
  'Groceries',
  'General supplies',
  'Alcohol',
  'Mixers',
  'Miscellaneous',
];

const createEventSchema = z.object({
  name: z.string().trim().min(1, 'Give your event a name.').max(120),
  description: z.string().trim().max(500).optional(),
  startDate: z.string().date().optional().or(z.literal('')),
  endDate: z.string().date().optional().or(z.literal('')),
});

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function createEvent(formData: FormData): Promise<ActionResult> {
  const parsed = createEventSchema.safeParse({
    name: formData.get('name'),
    description: formData.get('description') ?? undefined,
    startDate: formData.get('startDate') ?? '',
    endDate: formData.get('endDate') ?? '',
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.flatten().formErrors[0] ?? 'Please check the form.' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Please sign in first.' };

  const { name, description, startDate, endDate } = parsed.data;

  const { data: event, error } = await supabase
    .from('events')
    .insert({
      name,
      description: description || null,
      start_date: startDate || null,
      end_date: endDate || null,
      owner_id: user.id,
    })
    .select('id')
    .single();

  if (error || !event) {
    return { ok: false, error: error?.message ?? 'Could not create the event.' };
  }

  // Owner joins as a participant, using their profile display name.
  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, email')
    .eq('id', user.id)
    .maybeSingle();

  await supabase.from('participants').insert({
    event_id: event.id,
    profile_id: user.id,
    display_name: profile?.display_name || user.email?.split('@')[0] || 'Me',
    email: profile?.email ?? user.email ?? null,
    access_role: 'owner',
  });

  // Seed the default expense + shopping categories.
  await supabase
    .from('categories')
    .insert(DEFAULT_CATEGORIES.map((cat, i) => ({ event_id: event.id, name: cat, sort_order: i })));
  await supabase
    .from('shopping_categories')
    .insert(DEFAULT_CATEGORIES.map((cat, i) => ({ event_id: event.id, name: cat, sort_order: i })));

  redirect(`/events/${event.id}`);
}
