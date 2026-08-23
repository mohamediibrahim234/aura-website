import 'server-only';

import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

/**
 * Server-side anon-key client, for public catalogue reads inside Server Components
 * (shop grid, product detail — the ISR-cached pages). Same RLS as the browser client:
 * read-only by policy, not by convention.
 */
export function anonClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } }
  );
}

/**
 * Service-role client. Bypasses RLS entirely — this is the credential, not the anon
 * key, that makes every admin write and the checkout RPC possible. `server-only` makes
 * an accidental import from a Client Component a build error instead of a shipped
 * secret, the same guard already used on `src/lib/server/auth.ts`.
 *
 * Never import this outside a Route Handler / Server Component that has already run
 * `currentAdmin()` (admin writes) or that only calls the `place_order` RPC (checkout —
 * safe by construction, since that function validates price and stock server-side
 * regardless of who calls it).
 */
export function adminClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}
