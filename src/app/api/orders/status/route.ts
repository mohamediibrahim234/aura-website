import { NextResponse } from 'next/server';
import { adminClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Just the status for one order, by its customer-facing order number. Backs the
 * confirmation page's "did the webhook mark this paid yet" poll.
 *
 * This is deliberately NOT a Supabase Realtime subscription from the browser, despite
 * that being the original plan: `orders` has no anon SELECT policy (see the
 * migration) — guest orders have `user_id IS NULL`, and `auth.uid() = NULL` is never
 * true, so an anon-key subscription to postgres_changes on this table would silently
 * never fire for any order placed through this site, every one of which is a guest
 * order right now. Adding an anon policy that would let it fire would mean the anon
 * key — shipped in every page's JS — could list every guest order's name, phone, and
 * address with a single unauthenticated REST call. Polling this narrow, status-only
 * endpoint gets the same live-update UX without that trade.
 */
export async function GET(req: Request) {
  const orderNumber = new URL(req.url).searchParams.get('orderNumber');
  if (!orderNumber) return NextResponse.json({ error: 'orderNumber is required' }, { status: 400 });

  const { data, error } = await adminClient()
    .from('orders')
    .select('status')
    .eq('order_number', orderNumber)
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'not found' }, { status: 404 });

  return NextResponse.json({ status: data.status });
}
