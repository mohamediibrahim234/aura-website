// Deno runtime (Supabase Edge Functions). Deploy with:
//   supabase functions deploy create-paymob-order
//
// Called from the Next.js /api/checkout route AFTER place_order() has already created
// the order and deducted stock — this function never creates or prices an order itself,
// it only asks Paymob for a checkout URL for an order that already exists.
import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  loadPaymobConfig,
  paymobAuthenticate,
  paymobIframeUrl,
  paymobPaymentKey,
  paymobRegisterOrder,
  paymobWalletPay,
  type BillingData,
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

  // Payment gateway pending activation: this is the expected, documented state until
  // the merchant account is approved and real keys are set. Not an error — the caller
  // (CheckoutClient) treats this exactly like today's demo/no-gateway checkout.
  const config = loadPaymobConfig();
  if (!config) {
    return json({
      pending: true,
      reason: 'Payment gateway pending activation. Set PAYMOB_API_KEY and related secrets to go live.',
    });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  const { data: order, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', body.orderId)
    .maybeSingle();
  if (error || !order) return json({ error: 'Order not found.' }, 404);

  try {
    const amountCents = Math.round(Number(order.total) * 100);
    const authToken = await paymobAuthenticate(config.apiKey);
    const paymobOrderId = await paymobRegisterOrder(authToken, amountCents, order.order_number);

    await supabase
      .from('orders')
      .update({ paymob_order_id: String(paymobOrderId) })
      .eq('id', order.id);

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

    const integrationId =
      order.payment_method === 'vodafone' ? config.walletIntegrationId : config.cardIntegrationId;
    const paymentToken = await paymobPaymentKey(
      authToken,
      amountCents,
      paymobOrderId,
      integrationId,
      billing
    );

    const checkoutUrl =
      order.payment_method === 'vodafone'
        ? await paymobWalletPay(paymentToken, order.vodafone_number || order.phone)
        : paymobIframeUrl(config.iframeId, paymentToken);

    return json({ pending: false, checkoutUrl });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Paymob request failed.' }, 502);
  }
});
