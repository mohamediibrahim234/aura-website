import { NextResponse } from 'next/server';
import { adminClient } from '@/lib/supabase/server';
import { mapDbOrderToOrder } from '@/lib/supabase/mappers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Returns full order details for a specific, caller-supplied list of order numbers —
 * never "all orders for this email" (see the note on `myOrderNumbers` in
 * src/store/useShop.ts for why that would be a real cross-customer leak now that orders
 * live in one shared table). The account page only ever asks for order numbers this
 * browser recorded for itself right after placing them.
 */
export async function POST(req: Request) {
  let body: { orderNumbers?: string[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const orderNumbers = Array.isArray(body.orderNumbers)
    ? body.orderNumbers
        .filter((x): x is string => typeof x === 'string' && x.length <= 40)
        .slice(0, 50)
    : [];
  // Order numbers are unguessable (48 random bits, see migration 0002), which is what
  // keeps this public endpoint from being used to enumerate other customers' orders.
  if (!orderNumbers.length) return NextResponse.json({ orders: [] });

  const db = adminClient();
  const { data: orders, error } = await db
    .from('orders')
    .select('*')
    .in('order_number', orderNumbers)
    .order('created_at', { ascending: false });
  if (error) return NextResponse.json({ error: 'Lookup failed.' }, { status: 500 });
  if (!orders?.length) return NextResponse.json({ orders: [] });

  const { data: items, error: itemsError } = await db
    .from('order_items')
    .select('*')
    .in('order_id', orders.map((o) => o.id));
  if (itemsError) return NextResponse.json({ error: 'Lookup failed.' }, { status: 500 });

  const byOrder = new Map<string, typeof items>();
  for (const i of items ?? []) {
    if (!byOrder.has(i.order_id)) byOrder.set(i.order_id, []);
    byOrder.get(i.order_id)!.push(i);
  }

  return NextResponse.json({
    orders: orders.map((o) => mapDbOrderToOrder(o, byOrder.get(o.id) ?? [])),
  });
}
