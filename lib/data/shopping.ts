import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/types';

type ShoppingCategory = Database['public']['Tables']['shopping_categories']['Row'];
type ShoppingItem = Database['public']['Tables']['shopping_items']['Row'];

export interface ShoppingData {
  categories: ShoppingCategory[];
  items: ShoppingItem[];
}

export async function getShoppingData(eventId: string): Promise<ShoppingData> {
  const supabase = await createClient();
  const [{ data: categories }, { data: items }] = await Promise.all([
    supabase.from('shopping_categories').select('*').eq('event_id', eventId).order('sort_order'),
    supabase.from('shopping_items').select('*').eq('event_id', eventId).order('created_at'),
  ]);
  return { categories: categories ?? [], items: items ?? [] };
}
