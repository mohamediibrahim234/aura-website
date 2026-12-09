import { NextResponse } from 'next/server';
import { adminClient } from '@/lib/supabase/server';
import { discountFor, shippingFor } from '@/lib/shop';
import { escapeLike } from '@/lib/server/escapeLike';
import type { Coupon } from '@/lib/types';
import type { PlaceOrderItem, PlaceOrderPayload } from '@/lib/supabase/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface CartLineIn {
  productId: string;
  colourId: string;
  sizeId: string;
  qty: number;
}

interface CheckoutBody {
  items?: CartLineIn[];
  couponCode?: string | null;
  paymentMethod?: 'visa' | 'vodafone';
  cardLast4?: string | null;
  vodafoneNumber?: string | null;
  fullName?: string;
  phone?: string;
  email?: string | null;
  governorate?: string;
  city?: string;
  street?: string;
  notes?: string | null;
}

const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/**
 * Placing an order.
 *
 * The client sends WHICH product/colour/size and HOW MANY — never a price, never a
 * variant id it made up itself. Every variant id, display name, and price used below is
 * looked up fresh from the database in this handler; `place_order` then re-derives the
 * price a SECOND time from the same tables inside a locked transaction before it ever
 * writes a row. Two independent places the client's numbers could have been trusted,
 * and neither one is — this route's price is only used to size the coupon discount for
 * display consistency; `place_order`'s own read is what actually gets charged.
 */
export async function POST(req: Request) {
  let body: CheckoutBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
  if (!rawItems.length) {
    return NextResponse.json({ error: 'Your cart is empty.' }, { status: 400 });
  }

  const db = adminClient();

  // Resolve each (product, colour, size) selection to its real variant id, current
  // price, and display strings — all server-sourced, none of it from the request body.
  //
  // The select string's aliased embeds (`product:products(...)`) can't be statically
  // typed without Relationships metadata connecting product_variants to products/
  // product_colours/product_sizes in the hand-written Database type (see
  // src/lib/supabase/types.ts) — postgrest-js falls back to a GenericStringError for
  // the whole row rather than guessing. Same reason mappers.ts casts its own joined
  // reads explicitly instead of fighting the select-string parser for a shape it has no
  // way to verify at compile time.
  interface VariantJoinRow {
    id: string;
    price_override: number | null;
    product: { name_en: string; name_ar: string; price: number } | { name_en: string; name_ar: string; price: number }[] | null;
    colour: { name_en: string; name_ar: string; image_url: string | null } | { name_en: string; name_ar: string; image_url: string | null }[] | null;
    size: { label: string } | { label: string }[] | null;
  }

  const resolved = await Promise.all(
    rawItems.map(async (line) => {
      const qty = Math.max(1, Math.min(99, Math.round(Number(line.qty)) || 1));
      const { data, error } = await db
        .from('product_variants')
        .select(
          'id, price_override, product:products(name_en,name_ar,price), ' +
            'colour:product_colours(name_en,name_ar,image_url), size:product_sizes(label)'
        )
        .eq('product_id', line.productId)
        .eq('colour_id', line.colourId)
        .eq('size_id', line.sizeId)
        .maybeSingle();
      if (error || !data) return null;
      const row = data as unknown as VariantJoinRow;

      const product = Array.isArray(row.product) ? row.product[0] : row.product;
      const colour = Array.isArray(row.colour) ? row.colour[0] : row.colour;
      const size = Array.isArray(row.size) ? row.size[0] : row.size;
      if (!product || !colour || !size) return null;

      const unitPrice = row.price_override ?? product.price;
      const item: PlaceOrderItem = {
        variantId: row.id,
        qty,
        nameEn: product.name_en,
        nameAr: product.name_ar,
        image: colour.image_url,
        colourNameEn: colour.name_en,
        colourNameAr: colour.name_ar,
        sizeLabel: size.label,
      };
      return { item, unitPrice };
    })
  );

  const lines = resolved.filter((x): x is { item: PlaceOrderItem; unitPrice: number } => x !== null);
  if (!lines.length) {
    return NextResponse.json({ error: 'None of the items in your cart are available.' }, { status: 400 });
  }

  // Server-computed subtotal, from the prices just read above — this is what sizes the
  // coupon discount and the shipping threshold. place_order recomputes this a second
  // time itself and is the number that actually gets stored; this one only has to be
  // consistent with it, not identical in every intermediate rounding step.
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.item.qty, 0);

  let discount = 0;
  // Only set once a real, usable coupon matched — place_order increments used_count by
  // this exact code, so it must be the stored code, never the raw user input.
  let couponCode: string | null = null;
  const couponInput = str(body.couponCode, 40);
  if (couponInput) {
    const { data: row } = await db
      .from('coupons')
      .select('*')
      // ilike for case-insensitivity, with LIKE wildcards escaped so `%` cannot match
      // (and so apply, without counting against usage_limit) an arbitrary coupon.
      .ilike('code', escapeLike(couponInput))
      .eq('active', true)
      .maybeSingle();
    if (row) {
      const notExpired = !row.expires_at || new Date(row.expires_at).getTime() >= Date.now();
      const notUsedUp = row.usage_limit == null || row.used_count < row.usage_limit;
      if (notExpired && notUsedUp) {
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
        // Same function the client uses for its estimate — reused, not reimplemented,
        // so the two can never quietly drift apart.
        discount = discountFor(subtotal, coupon);
        couponCode = row.code;
      }
    }
  }

  const shipping = shippingFor(subtotal - discount);
  const payment = body.paymentMethod === 'vodafone' ? 'vodafone' : 'visa';

  const payload: PlaceOrderPayload = {
    items: lines.map((l) => l.item),
    discount,
    shipping,
    couponCode,
    paymentMethod: payment,
    cardLast4: str(body.cardLast4, 4) || null,
    vodafoneNumber: str(body.vodafoneNumber, 20) || null,
    fullName: str(body.fullName, 120),
    phone: str(body.phone, 40),
    email: str(body.email, 160) || null,
    governorate: str(body.governorate, 80),
    city: str(body.city, 80),
    street: str(body.street, 240),
    notes: str(body.notes, 500) || null,
    userId: null, // guest checkout only for now — see README note on customer auth
  };

  if (!payload.fullName || !payload.phone || !payload.governorate || !payload.city || !payload.street) {
    return NextResponse.json({ error: 'Missing shipping details.' }, { status: 400 });
  }

  const { data, error } = await db.rpc('place_order', {
    payload: payload as unknown as Record<string, unknown>,
  });

  if (error) {
    const msg = error.message || '';
    if (msg.includes('insufficient_stock')) {
      return NextResponse.json(
        { error: 'One or more items just sold out. Please review your cart.' },
        { status: 409 }
      );
    }
    if (msg.includes('variant_not_found')) {
      return NextResponse.json({ error: 'One or more items are no longer available.' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Could not place the order.' }, { status: 500 });
  }

  const order = data as { orderId: string; orderNumber: string; total: number };

  // The order already exists and stock is already deducted at this point.
  // Everything past here is "ask Paymob for a Unified Checkout URL for it"
  // (Intention API: one POST to /v1/intention/ → client_secret → redirect URL).
  // Failing to reach Paymob must not fail the checkout itself; it degrades to
  // the same pending-gateway fallback the Edge Function returns when its secrets
  // are unset, leaving the order in `pending` for an admin to mark paid manually.
  let checkoutUrl: string | null = null;
  let paymentPending = true;
  let paymentPendingReason: string | undefined;
  try {
    const { data: paymobResult, error: fnError } = await db.functions.invoke('create-paymob-order', {
      body: { orderId: order.orderId },
    });
    if (!fnError && paymobResult) {
      paymentPending = !!paymobResult.pending;
      checkoutUrl = paymobResult.checkoutUrl ?? null;
      // Populated only when gateway secrets are not yet configured — useful for
      // debugging without surfacing sensitive details to the customer.
      paymentPendingReason = paymobResult.reason ?? undefined;
    }
  } catch {
    // Edge Function unreachable / not deployed yet — same fallback as "pending".
  }

  return NextResponse.json({ ...order, checkoutUrl, paymentPending, paymentPendingReason });
}
