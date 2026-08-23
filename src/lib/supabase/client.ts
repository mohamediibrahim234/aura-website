'use client';

import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

/**
 * Browser client, anon key. RLS gives this key public SELECT on the catalogue tables
 * and nothing else — no insert/update/delete policy exists on any table (see the
 * migration), so a compromised or malicious client cannot write regardless of what it
 * sends. Used for direct storefront reads and the Realtime subscription on the order
 * confirmation page.
 */
export function createBrowserClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
