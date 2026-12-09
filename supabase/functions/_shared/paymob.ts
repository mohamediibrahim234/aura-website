// Deno runtime (Supabase Edge Functions) — not part of the Next.js build.
// Paymob Intention API (current recommended flow, June 2026):
//   1. POST /v1/intention/  →  client_secret + intention_order_id
//   2. Redirect to Unified Checkout:
//      https://accept.paymob.com/unifiedcheckout/?publicKey=...&clientSecret=...
//   3. Paymob POSTs a Transaction Processed Callback (webhook) → verify HMAC.
//
// Replaces the legacy Accept v2 three-step flow (Auth → Order Registration →
// Payment Key → iframe) which is no longer the recommended integration path.

const BASE = 'https://accept.paymob.com';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

export interface PaymobConfig {
  /** Secret Key from Paymob Dashboard → Developers → API Keys. Used server-side
   *  only (Authorization: Token header). Never expose to the browser.
   *  Env var: PAYMOB_SECRET_KEY (or legacy PAYMOB_API_KEY as a fallback). */
  secretKey: string;

  /** Public Key from Paymob Dashboard. Passed as a query parameter in the
   *  Unified Checkout redirect URL — safe for the browser to see.
   *  Env var: PAYMOB_PUBLIC_KEY */
  publicKey: string;

  /** Integration IDs assigned per payment channel in the Paymob Dashboard.
   *  Passed as the payment_methods array in the intention payload. */
  cardIntegrationId: number;
  walletIntegrationId: number;

  /** HMAC Secret from Paymob Dashboard, used to verify webhook callbacks. */
  hmacSecret: string;
}

/** Reads config from the environment. Returns null if anything required is
 *  unset — the caller treats that as "gateway pending activation", not an
 *  error. PAYMOB_API_KEY is accepted as a legacy alias for PAYMOB_SECRET_KEY
 *  so existing deployments continue to work during a credentials rollover. */
export function loadPaymobConfig(): PaymobConfig | null {
  const secretKey =
    Deno.env.get('PAYMOB_SECRET_KEY') ?? Deno.env.get('PAYMOB_API_KEY');
  const publicKey = Deno.env.get('PAYMOB_PUBLIC_KEY');
  const cardIntegrationId = Deno.env.get('PAYMOB_CARD_INTEGRATION_ID');
  const walletIntegrationId = Deno.env.get('PAYMOB_WALLET_INTEGRATION_ID');
  const hmacSecret = Deno.env.get('PAYMOB_HMAC_SECRET');

  if (!secretKey || !publicKey || !cardIntegrationId || !walletIntegrationId || !hmacSecret) {
    return null;
  }
  return {
    secretKey,
    publicKey,
    cardIntegrationId: Number(cardIntegrationId),
    walletIntegrationId: Number(walletIntegrationId),
    hmacSecret,
  };
}

// ---------------------------------------------------------------------------
// HTTP helper
// ---------------------------------------------------------------------------

async function post(path: string, body: unknown, secretKey?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (secretKey) {
    // Intention API uses "Token <secret_key>" — distinct from the legacy
    // Bearer auth-token pattern.
    headers['Authorization'] = `Token ${secretKey}`;
  }
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      `Paymob ${path} failed (${res.status}): ${JSON.stringify(data).slice(0, 400)}`
    );
  }
  return data;
}

// ---------------------------------------------------------------------------
// Intention API
// ---------------------------------------------------------------------------

export interface BillingData {
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  street: string;
  city: string;
  country: string;
}

export interface IntentionItem {
  name: string;
  description?: string;
  /** Amount for this line item in the **smallest currency unit** (integer). */
  amount: number;
  quantity: number;
}

export interface CreateIntentionParams {
  /** Total amount in the **smallest currency unit** (e.g. piastres for EGP).
   *  Must be a positive integer. */
  amountCents: number;
  currency: string;
  /** Integration IDs accepted for this intention (at least one required). */
  integrationIds: number[];
  items: IntentionItem[];
  billingData: BillingData;
  /** Your internal order reference — returned in the webhook so you can
   *  correlate without needing a second lookup. */
  specialReference: string;
  /** The URL where Paymob POSTs the Transaction Processed Callback. Optional:
   *  when omitted, Paymob falls back to the Notification URL configured on
   *  each Integration ID in the dashboard. Specify it here to override that
   *  default per-intention. */
  notificationUrl?: string;
  /** The URL Paymob redirects the customer's browser to after payment
   *  completes (card redirect, or wallet OTP finished). */
  redirectionUrl?: string;
}

export interface PaymobIntentionResponse {
  id: string;
  client_secret: string;
  intention_order_id: number;
  amount: number;
  currency: string;
  status: string;
}

/**
 * Creates a Paymob Payment Intention.
 *
 * One server-side call replaces the legacy three-step sequence
 * (Auth → Order Registration → Payment Key).
 *
 * @returns The full intention response, including `client_secret` and
 *          `intention_order_id`.
 */
export async function paymobCreateIntention(
  config: PaymobConfig,
  params: CreateIntentionParams
): Promise<PaymobIntentionResponse> {
  const body: Record<string, unknown> = {
    amount: params.amountCents,
    currency: params.currency,
    payment_methods: params.integrationIds,
    items: params.items,
    billing_data: {
      ...params.billingData,
      apartment: 'NA',
      floor: 'NA',
      building: 'NA',
      state: 'NA',
      postal_code: 'NA',
      shipping_method: 'NA',
    },
    customer: {
      first_name: params.billingData.first_name,
      last_name: params.billingData.last_name,
      email: params.billingData.email,
    },
    special_reference: params.specialReference,
  };

  if (params.notificationUrl) body.notification_url = params.notificationUrl;
  if (params.redirectionUrl) body.redirection_url = params.redirectionUrl;

  const data = await post('/v1/intention/', body, config.secretKey);
  return data as PaymobIntentionResponse;
}

/**
 * Constructs the Unified Checkout redirect URL.
 *
 * The customer is sent here immediately after your backend creates the
 * intention. Paymob's hosted page handles card entry, 3DS, wallet OTP, and
 * installment selection — no iframe ID required.
 */
export function paymobUnifiedCheckoutUrl(
  publicKey: string,
  clientSecret: string
): string {
  return `${BASE}/unifiedcheckout/?publicKey=${encodeURIComponent(publicKey)}&clientSecret=${encodeURIComponent(clientSecret)}`;
}

// ---------------------------------------------------------------------------
// HMAC Verification (Transaction Processed Callback)
// ---------------------------------------------------------------------------

/**
 * The fixed set of transaction-object fields Paymob concatenates to produce
 * the HMAC, in this exact lexicographical order.  Getting the field list or
 * order wrong silently accepts forged callbacks, so it must exactly match
 * Paymob's documented specification.
 */
const HMAC_FIELD_ORDER = [
  'amount_cents',
  'created_at',
  'currency',
  'error_occured',
  'has_parent_transaction',
  'id',
  'integration_id',
  'is_3d_secure',
  'is_auth',
  'is_capture',
  'is_refunded',
  'is_standalone_payment',
  'is_voided',
  'order.id',
  'owner',
  'pending',
  'source_data.pan',
  'source_data.sub_type',
  'source_data.type',
  'success',
] as const;

function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc != null && typeof acc === 'object') {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

/**
 * Recomputes Paymob's transaction-callback HMAC (SHA-512) over the exact,
 * order-sensitive field concatenation Paymob documents, and returns it as a
 * lowercase hex string.
 *
 * Works for both the legacy callback (`payload.obj`) and the Intention API
 * callback (`payload.transaction`): the transaction object shape is identical
 * in both cases; only the envelope differs.
 */
export async function computePaymobHmac(
  transaction: Record<string, unknown>,
  secret: string
): Promise<string> {
  const concatenated = HMAC_FIELD_ORDER.map((path) => {
    const v = getNestedValue(transaction, path);
    if (v === null || v === undefined) return '';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    return String(v);
  }).join('');

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(concatenated));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Constant-time-ish hex comparison — avoids a naive === that short-circuits
 *  on first mismatch and could theoretically leak timing. */
export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
