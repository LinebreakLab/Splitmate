'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './types';

/** Browser Supabase client. Used by client components for reads (RLS-protected). */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
