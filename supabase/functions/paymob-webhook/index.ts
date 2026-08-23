// Deno runtime (Supabase Edge Functions). Deploy with:
//   supabase functions deploy paymob-webhook --no-verify-jwt
//
// --no-verify-jwt is required: Paymob calls this directly with no Supabase auth header
// at all. The HMAC check below is what authenticates the caller instead — it is not
// optional and this function refuses to process anything without a valid one.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { computePaymobHmac, loadPaymobConfig, timingSafeEqualHex } from '../_shared/paymob.ts';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

interface PaymobTransaction {
  id: number;
  success: boolean;
  pending: boolean;
  amount_cents: number;
  created_at: string;
  currency: string;
  error_occured: boolean;
  has_parent_transaction: boolean;
  integration_id: number;
  is_3d_secure: boolean;
  is_auth: boolean;
  is_capture: boolean;
  is_refunded: boolean;
  is_standalone_payment: boolean;
  is_voided: boolean;
  order: { id: number };
  owner: number;
  source_data?: { pan?: string; sub_type?: string; type?: string };
}

Deno.serve(async (req) => {
  const config = loadPaymobConfig();
  if (!config) {
    // The gateway isn't configured, so a callback claiming to be from it cannot be
    // genuine — nothing to verify against, nothing to update.
    return json({ error: 'Paymob is not configured on this deployment.' }, 503);
  }

  const url = new URL(req.url);
  const providedHmac = url.searchParams.get('hmac');
  if (!providedHmac) return json({ error: 'Missing hmac.' }, 400);

  let payload: { type?: string; obj?: PaymobTransaction };
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'Invalid payload.' }, 400);
  }
  const txn = payload.obj;
  if (!txn) return json({ error: 'Missing transaction object.' }, 400);

  // Authenticates the caller. This is the entire security boundary for this endpoint —
  // it is publicly reachable with no other credential, so a mismatch here must reject
  // outright rather than "process anyway and log a warning".
  const expected = await computePaymobHmac(txn as unknown as Record<string, unknown>, config.hmacSecret);
  if (!timingSafeEqualHex(providedHmac.toLowerCase(), expected)) {
    return json({ error: 'HMAC verification failed.' }, 401);
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  const { data: order, error } = await supabase
    .from('orders')
    .select('id, status')
    .eq('paymob_order_id', String(txn.order.id))
    .maybeSingle();
  if (error || !order) return json({ error: 'No matching order.' }, 404);

  if (txn.pending) {
    // Nothing to do yet — acknowledge so Paymob doesn't retry, wait for the final
    // success/failure callback.
    return json({ ok: true, pending: true });
  }

  if (txn.success) {
    // mark_order_paid is idempotent by construction (paymob_transaction_id is UNIQUE),
    // so a duplicate callback for a transaction already recorded is a no-op, not a
    // double-process.
    const { data: applied, error: rpcError } = await supabase.rpc('mark_order_paid', {
      p_order_id: order.id,
      p_transaction_id: String(txn.id),
    });
    if (rpcError) return json({ error: rpcError.message }, 500);
    return json({ ok: true, applied });
  }

  // Failed/declined: stock was reserved at order-placement time (see place_order in
  // supabase/migrations/0001_init.sql), so a failed payment has to give it back.
  const { error: cancelError } = await supabase.rpc('cancel_order_and_restock', {
    p_order_id: order.id,
  });
  if (cancelError) return json({ error: cancelError.message }, 500);
  return json({ ok: true, cancelled: true });
});
