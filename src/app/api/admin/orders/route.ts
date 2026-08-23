import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/server/auth';
import { adminClient } from '@/lib/supabase/server';
import { mapDbOrderToOrder } from '@/lib/supabase/mappers';
import type { OrderStatus } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function requireAdmin() {
  const admin = await currentAdmin();
  return admin ? null : NextResponse.json({ error: 'unauthorized' }, { status: 401 });
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  const db = adminClient();
  const { data: orders, error } = await db
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!orders?.length) return NextResponse.json({ orders: [] });

  const { data: items, error: itemsError } = await db
    .from('order_items')
    .select('*')
    .in('order_id', orders.map((o) => o.id));
  if (itemsError) return NextResponse.json({ error: itemsError.message }, { status: 500 });

  const byOrder = new Map<string, typeof items>();
  for (const i of items ?? []) {
    if (!byOrder.has(i.order_id)) byOrder.set(i.order_id, []);
    byOrder.get(i.order_id)!.push(i);
  }

  return NextResponse.json({
    orders: orders.map((o) => ({ ...mapDbOrderToOrder(o, byOrder.get(o.id) ?? []), _dbId: o.id })),
  });
}

/**
 * Sets order status. A move to 'cancelled' goes through `cancel_order_and_restock`
 * (same RPC the Paymob webhook uses for a failed payment) so stock is always restored
 * through the one code path, not duplicated here.
 */
export async function PATCH(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { orderId, status } = await req.json().catch(() => ({}));
  if (!orderId || !status) {
    return NextResponse.json({ error: 'orderId and status are required.' }, { status: 400 });
  }

  const db = adminClient();

  if (status === 'cancelled') {
    const { error } = await db.rpc('cancel_order_and_restock', { p_order_id: orderId });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  } else {
    const { error } = await db
      .from('orders')
      .update({ status: status as OrderStatus })
      .eq('id', orderId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
