// Deno runtime (Supabase Edge Functions). Deploy with:
//   supabase functions deploy paymob-webhook --no-verify-jwt
//
// --no-verify-jwt is REQUIRED: Paymob POSTs directly to this URL with no
// Supabase auth header at all.  The HMAC check below is the entire security
// boundary for this publicly-accessible endpoint — it must reject on any
// mismatch rather than logging a warning and continuing.
//
// Paymob Intention API callback shape:
//   POST body: JSON with top-level keys including `type`, `obj` or
//              `transaction`, `intention`, and optionally `hmac`.
//   The HMAC may also arrive as the `hmac` query-string parameter.
//
// This handler is intentionally neutral about which shape arrives:
//   - Prefers payload.transaction (Intention API callback envelope).
//   - Falls back to payload.obj    (legacy Accept API envelope, still sent
//     by some older merchant account configurations).
//   - Reads `hmac` from the query string first, then the body, so it works
//     regardless of which delivery mode Paymob uses.
//
// Correlates the callback to our order using:
//   1. orders.paymob_order_id  ==  txn.order.id   (primary, most reliable)
//   2. orders.order_number     ==  payload.intention.special_reference
//                                  OR  txn.order.merchant_order_id
//      (fallback when paymob_order_id wasn't stored, e.g. the intention call
//       succeeded but the DB update in create-paymob-order failed to commit)

import { createClient } from 'npm:@supabase/supabase-js@2';
import { computePaymobHmac, loadPaymobConfig, timingSafeEqualHex } from '../_shared/paymob.ts';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// Shape common to both the Intention API `transaction` field and the legacy
// `obj` field — the transaction object is identical in both envelopes.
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
  order: {
    id: number;
    merchant_order_id?: string;
  };
  owner: number;
  source_data?: { pan?: string; sub_type?: string; type?: string };
}

interface PaymobIntentionEnvelope {
  special_reference?: string;
}

interface PaymobPayload {
  type?: string;
  // Intention API envelope
  transaction?: PaymobTransaction;
  intention?: PaymobIntentionEnvelope;
  // Legacy Accept API envelope
  obj?: PaymobTransaction;
  // Body-level HMAC (used by some callback configurations)
  hmac?: string;
}

Deno.serve(async (req) => {
  const config = loadPaymobConfig();
  if (!config) {
    // The gateway isn't configured, so a callback claiming to be from it
    // cannot be genuine — nothing to verify against, nothing to update.
    return json({ error: 'Paymob is not configured on this deployment.' }, 503);
  }

  // -------------------------------------------------------------------------
  // Parse the request body
  // -------------------------------------------------------------------------
  let payload: PaymobPayload;
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'Invalid JSON payload.' }, 400);
  }

  // -------------------------------------------------------------------------
  // Extract the transaction object — supports both callback envelopes
  // -------------------------------------------------------------------------
  const txn: PaymobTransaction | undefined = payload.transaction ?? payload.obj;
  if (!txn) return json({ error: 'Missing transaction object.' }, 400);

  // -------------------------------------------------------------------------
  // HMAC verification — the only security boundary for this open endpoint
  //
  // Check query-string first (legacy delivery mode), then body (Intention API
  // delivery mode).  Both carry the same HMAC value; only the delivery
  // location differs.
  // -------------------------------------------------------------------------
  const url = new URL(req.url);
  const providedHmac =
    (url.searchParams.get('hmac') ?? payload.hmac ?? '').toLowerCase();

  if (!providedHmac) return json({ error: 'Missing HMAC.' }, 400);

  const expected = await computePaymobHmac(
    txn as unknown as Record<string, unknown>,
    config.hmacSecret
  );

  if (!timingSafeEqualHex(providedHmac, expected)) {
    return json({ error: 'HMAC verification failed.' }, 401);
  }

  // -------------------------------------------------------------------------
  // Database lookup
  // -------------------------------------------------------------------------
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  // Primary lookup: paymob_order_id stored when the intention was created.
  let { data: order, error } = await supabase
    .from('orders')
    .select('id, status, total')
    .eq('paymob_order_id', String(txn.order.id))
    .maybeSingle();

  // Fallback lookup: match on order_number via special_reference / merchant_order_id.
  // Handles the edge case where the intention succeeded but the DB update in
  // create-paymob-order did not commit (e.g. the Edge Function timed out
  // after the Paymob call but before the Supabase update).
  if (!error && !order) {
    const ref =
      payload.intention?.special_reference ??
      txn.order.merchant_order_id ??
      null;

    if (ref) {
      const fallback = await supabase
        .from('orders')
        .select('id, status, total')
        .eq('order_number', ref)
        .maybeSingle();
      order = fallback.data;
      error = fallback.error;
    }
  }

  if (error || !order) return json({ error: 'No matching order.' }, 404);

  // -------------------------------------------------------------------------
  // State machine
  // -------------------------------------------------------------------------

  if (txn.pending) {
    // Nothing to do yet — acknowledge so Paymob doesn't retry, wait for the
    // final success/failure callback.
    return json({ ok: true, pending: true });
  }

  // The HMAC proves Paymob sent this transaction, not that it was for THIS order's
  // amount (the fallback lookup key above is not covered by the HMAC). Reject any
  // transaction whose signed amount/currency does not match the order.
  if (
    Number(txn.amount_cents) !== Math.round(Number(order.total) * 100) ||
    String(txn.currency).toUpperCase() !== 'EGP'
  ) {
    return json({ error: 'Amount mismatch.' }, 400);
  }

  if (txn.success) {
    // mark_order_paid is idempotent by construction: orders.paymob_transaction_id
    // is UNIQUE, so a duplicate callback for an already-recorded transaction
    // is a no-op rather than a double-process.
    const { data: applied, error: rpcError } = await supabase.rpc(
      'mark_order_paid',
      {
        p_order_id: order.id,
        p_transaction_id: String(txn.id),
      }
    );
    if (rpcError) return json({ error: 'Could not update order.' }, 500);
    return json({ ok: true, applied });
  }

  // Failed / declined: stock was reserved at order-placement time (see
  // place_order in supabase/migrations/0001_init.sql), so a failed payment
  // has to give it back — but only for a still-pending order. A late or replayed
  // failure callback must never cancel (and restock) an order that was already paid.
  if (order.status !== 'pending') return json({ ok: true, ignored: order.status });

  const { error: cancelError } = await supabase.rpc('cancel_order_and_restock', {
    p_order_id: order.id,
  });
  if (cancelError) return json({ error: 'Could not update order.' }, 500);
  return json({ ok: true, cancelled: true });
});
