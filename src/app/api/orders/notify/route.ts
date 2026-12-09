import { NextResponse } from 'next/server';
import { adminEmails } from '@/lib/server/auth';
import { sendOrderNotification, type OrderEmail } from '@/lib/server/email';
import { adminClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Emails the admins about a just-placed order.
 *
 * The request carries ONLY the order number. Every value in the email is read from the
 * database, so this public endpoint cannot be used to send arbitrary "new order" emails
 * from the shop's sender address. Each order is notified at most once, and only within a
 * few minutes of being placed, so it cannot be used to spam the admins either.
 */
const FRESH_MS = 15 * 60_000;
const notified = new Set<string>();

const PAYMENT_LABEL: Record<string, string> = { visa: 'Visa (card)', vodafone: 'Vodafone Cash' };

export async function POST(req: Request) {
  let body: { orderNumber?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid request' }, { status: 400 });
  }

  const orderNumber = typeof body.orderNumber === 'string' ? body.orderNumber.slice(0, 40) : '';
  if (!orderNumber || notified.has(orderNumber)) return NextResponse.json({ ok: true });

  const db = adminClient();
  const { data: o } = await db.from('orders').select('*').eq('order_number', orderNumber).maybeSingle();
  if (!o || Date.now() - new Date(o.created_at).getTime() > FRESH_MS) {
    return NextResponse.json({ ok: true });
  }
  notified.add(orderNumber);

  const { data: items } = await db.from('order_items').select('*').eq('order_id', o.id);

  const order: OrderEmail = {
    id: o.order_number,
    createdAt: o.created_at,
    total: Number(o.total),
    subtotal: Number(o.subtotal),
    discount: Number(o.discount),
    shipping: Number(o.shipping),
    currency: 'EGP',
    payment: PAYMENT_LABEL[o.payment_method ?? ''] ?? String(o.payment_method ?? 'unknown'),
    customer: {
      name: o.full_name,
      phone: o.phone,
      email: o.email ?? undefined,
      governorate: o.governorate,
      city: o.city,
      street: o.street,
      notes: o.notes ?? undefined,
    },
    items: (items ?? []).map((i) => ({
      name: i.name_en,
      colour: i.colour_name_en ?? '',
      size: i.size_label ?? '',
      qty: i.qty,
      price: Number(i.unit_price),
    })),
  };

  const result = await sendOrderNotification(await adminEmails(), order);

  // Always 200. The customer's order is already placed; a mail failure is an operator
  // problem, not something that should surface as a checkout error.
  return NextResponse.json({ ok: true, sent: result && 'sent' in result ? result.sent : undefined });
}
