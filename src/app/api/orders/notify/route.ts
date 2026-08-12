import { NextResponse } from 'next/server';
import { adminEmails, clientIp } from '@/lib/server/auth';
import { sendOrderNotification, type OrderEmail } from '@/lib/server/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Light throttle: this endpoint is public by necessity (guest checkout has no session). */
const RATE_LIMIT = 12;
const RATE_WINDOW_MS = 60_000;
const hits = new Map<string, { n: number; since: number }>();

function rateLimited(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.since > RATE_WINDOW_MS) {
    hits.set(ip, { n: 1, since: now });
    return false;
  }
  h.n += 1;
  return h.n > RATE_LIMIT;
}

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export async function POST(req: Request) {
  if (rateLimited(clientIp(req))) {
    return NextResponse.json({ error: 'too many requests' }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid request' }, { status: 400 });
  }

  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
  const rawCustomer = (body.customer ?? {}) as Record<string, unknown>;

  // Rebuild the payload field by field. Nothing from the request reaches the email
  // untyped or unbounded, and the HTML renderer escapes every value it interpolates.
  const order: OrderEmail = {
    id: str(body.id, 40) || 'unknown',
    createdAt: str(body.createdAt, 40) || new Date().toISOString(),
    total: num(body.total),
    subtotal: num(body.subtotal),
    discount: num(body.discount),
    shipping: num(body.shipping),
    currency: str(body.currency, 8) || 'EGP',
    payment: str(body.payment, 40) || 'unknown',
    customer: {
      name: str(rawCustomer.name, 120),
      phone: str(rawCustomer.phone, 40),
      email: str(rawCustomer.email, 160) || undefined,
      governorate: str(rawCustomer.governorate, 80),
      city: str(rawCustomer.city, 80),
      street: str(rawCustomer.street, 240),
      notes: str(rawCustomer.notes, 500) || undefined,
    },
    items: rawItems.map((raw) => {
      const i = (raw ?? {}) as Record<string, unknown>;
      return {
        name: str(i.name, 120),
        colour: str(i.colour, 60),
        size: str(i.size, 30),
        qty: Math.max(1, Math.min(999, Math.round(num(i.qty)) || 1)),
        price: num(i.price),
      };
    }),
  };

  if (!order.items.length) {
    return NextResponse.json({ error: 'order has no items' }, { status: 400 });
  }

  const result = await sendOrderNotification(await adminEmails(), order);

  // Always 200. The customer's order is already placed; a mail failure is an operator
  // problem, not something that should surface as a checkout error.
  return NextResponse.json({ ok: true, ...result });
}
