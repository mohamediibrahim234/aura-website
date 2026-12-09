// Deno runtime (Supabase Edge Functions). Deploy with:
//   supabase functions deploy create-paymob-order
//
// Called from the Next.js /api/checkout route AFTER place_order() has already
// created the order and deducted stock — this function never creates or prices
// an order itself, it only asks Paymob for a checkout URL for an order that
// already exists in our database.
//
// Flow (Intention API):
//   1. Read order from Supabase.
//   2. POST /v1/intention/ → get client_secret + intention_order_id.
//   3. Store intention_order_id in orders.paymob_order_id (used later by the
//      webhook to find the right order).
//   4. Return the Unified Checkout redirect URL to the Next.js caller.

import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  loadPaymobConfig,
  paymobCreateIntention,
  paymobUnifiedCheckoutUrl,
  type BillingData,
  type IntentionItem,
} from '../_shared/paymob.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });

  let body: { orderId?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }
  if (!body.orderId) return json({ error: 'orderId is required.' }, 400);

  // Payment gateway pending activation: this is the expected, documented
  // state until the merchant account is approved and real keys are set.
  // Not an error — CheckoutClient treats this exactly like the demo checkout
  // (straight to the confirmation page, order left pending for the admin).
  const config = loadPaymobConfig();
  if (!config) {
    return json({
      pending: true,
      reason:
        'Payment gateway pending activation. Set PAYMOB_SECRET_KEY, PAYMOB_PUBLIC_KEY, ' +
        'PAYMOB_CARD_INTEGRATION_ID, PAYMOB_WALLET_INTEGRATION_ID and PAYMOB_HMAC_SECRET ' +
        'as Edge Function secrets to go live.',
    });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  // Fetch the order that place_order() already created and priced.
  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', body.orderId)
    .maybeSingle();
  if (error || !order) return json({ error: 'Order not found.' }, 404);

  try {
    const amountCents = Math.round(Number(order.total) * 100);

    // Split full_name into first/last for Paymob's billing_data.
    const [firstName, ...rest] = String(order.full_name || 'Customer').split(' ');
    const billing: BillingData = {
      first_name: firstName || 'Customer',
      last_name: rest.join(' ') || 'AURA',
      email: order.email || 'noemail@aurastudio.test',
      phone_number: order.phone,
      street: order.street,
      city: order.city,
      country: 'EG',
    };

    // The payment_methods array controls which checkout options Paymob shows.
    // For Vodafone Cash we expose only the wallet integration; for card we
    // expose only the card integration.  Both are handled by the same
    // Unified Checkout URL — no separate wallet pay-by-phone call needed.
    const integrationId =
      order.payment_method === 'vodafone'
        ? config.walletIntegrationId
        : config.cardIntegrationId;

    // Build items array: one aggregate line for the whole order total so the
    // amounts always balance (items sum == intention amount).
    const items: IntentionItem[] = [
      {
        name: `AURA Order ${order.order_number}`,
        description: `Order ${order.order_number}`,
        amount: amountCents,
        quantity: 1,
      },
    ];

    // After the customer completes (or cancels) payment on Paymob's hosted
    // page, Paymob redirects their browser to this URL.  We send them to the
    // order confirmation page which polls /api/orders/status every 5s and
    // shows "paid" as soon as the webhook has flipped the order status.
    //
    // SITE_URL is set as an Edge Function secret so no code change is needed
    // between sandbox (http://localhost:3100) and production (https://...).
    const siteUrl = (Deno.env.get('SITE_URL') ?? 'http://localhost:3100').replace(/\/$/, '');
    const redirectionUrl = `${siteUrl}/en/order/${order.order_number}`;

    // Create the intention — one call replaces the legacy three-step sequence.
    const intention = await paymobCreateIntention(config, {
      amountCents,
      currency: 'EGP',
      integrationIds: [integrationId],
      items,
      billingData: billing,
      // special_reference is echoed back in the webhook; we use order_number
      // as the correlation key because it's human-readable and unique.
      specialReference: order.order_number,
      redirectionUrl,
    });

    // Persist the Paymob order ID so the webhook can find this order row by
    // matching paymob_order_id = intention.intention_order_id.
    await supabase
      .from('orders')
      .update({ paymob_order_id: String(intention.intention_order_id) })
      .eq('id', order.id);

    // Hand the customer the Unified Checkout URL.
    const checkoutUrl = paymobUnifiedCheckoutUrl(config.publicKey, intention.client_secret);

    return json({ pending: false, checkoutUrl });
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'Paymob request failed.' },
      502
    );
  }
});
