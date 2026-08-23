import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/server/auth';
import { adminClient } from '@/lib/supabase/server';
import type { Coupon } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function requireAdmin() {
  const admin = await currentAdmin();
  return admin ? null : NextResponse.json({ error: 'unauthorized' }, { status: 401 });
}

const toRow = (c: Coupon) => ({
  code: c.code,
  type: c.type,
  value: c.value,
  expires_at: c.expiresAt ?? null,
  usage_limit: c.usageLimit ?? null,
  used_count: c.usedCount,
  active: c.active,
});

const fromRow = (r: {
  id: string;
  code: string;
  type: string;
  value: number;
  expires_at: string | null;
  usage_limit: number | null;
  used_count: number;
  active: boolean;
}): Coupon => ({
  id: r.id,
  code: r.code,
  type: r.type as Coupon['type'],
  value: r.value,
  expiresAt: r.expires_at ?? undefined,
  usageLimit: r.usage_limit ?? undefined,
  usedCount: r.used_count,
  active: r.active,
});

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { data, error } = await adminClient().from('coupons').select('*').order('code');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ coupons: (data ?? []).map(fromRow) });
}

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const c: Coupon = await req.json();
  if (!c.code?.trim()) return NextResponse.json({ error: 'Code is required.' }, { status: 400 });

  const db = adminClient();
  const row = toRow(c);

  if (c.id) {
    const { data, error } = await db.from('coupons').update(row).eq('id', c.id).select().single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ coupon: fromRow(data) });
  }

  const { data, error } = await db.from('coupons').insert(row).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ coupon: fromRow(data) });
}

export async function DELETE(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id } = await req.json().catch(() => ({ id: null }));
  if (!id) return NextResponse.json({ error: 'No coupon selected.' }, { status: 400 });

  const { error } = await adminClient().from('coupons').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
