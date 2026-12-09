import { NextResponse } from 'next/server';
import { adminClient } from '@/lib/supabase/server';
import { discountFor } from '@/lib/shop';
import { escapeLike } from '@/lib/server/escapeLike';
import type { Coupon } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Checks one coupon code against the database and returns the discount it would apply
 * to `subtotal`. Deliberately not a page prop: `coupons` has no anon RLS policy at all
 * (see the migration), so the full table is never sent to the browser — a customer can
 * only learn about a code they already typed, and gets a live, non-cached answer
 * (usage-limit counts can't go stale the way an ISR-cached list would).
 *
 * Reuses `discountFor` from src/lib/shop.ts — the exact function the client used
 * against its local Zustand coupon list before this migration — so the math here and in
 * /api/checkout can never quietly drift apart.
 */
export async function POST(req: Request) {
  let body: { code?: string; subtotal?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });
  }

  const code = String(body.code ?? '').trim().slice(0, 40);
  const subtotal = Number(body.subtotal) || 0;
  if (!code) return NextResponse.json({ ok: false, error: 'invalid' });

  const { data: row } = await adminClient()
    .from('coupons')
    .select('*')
    // Wildcards escaped: otherwise `%` would match (and reveal) a real coupon code.
    .ilike('code', escapeLike(code))
    .eq('active', true)
    .maybeSingle();

  if (!row) return NextResponse.json({ ok: false, error: 'invalid' });

  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
    return NextResponse.json({ ok: false, error: 'expired' });
  }
  if (row.usage_limit != null && row.used_count >= row.usage_limit) {
    return NextResponse.json({ ok: false, error: 'usedUp' });
  }

  const coupon: Coupon = {
    id: row.id,
    code: row.code,
    type: row.type,
    value: row.value,
    expiresAt: row.expires_at ?? undefined,
    usageLimit: row.usage_limit ?? undefined,
    usedCount: row.used_count,
    active: row.active,
  };

  return NextResponse.json({ ok: true, code: row.code, discount: discountFor(subtotal, coupon) });
}
