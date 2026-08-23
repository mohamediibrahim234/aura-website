// Deno runtime (Supabase Edge Functions) — not part of the Next.js build.
// Paymob's documented Accept API contract: Authentication -> Order Registration ->
// Payment Key, then either the card iframe URL or a wallet redirect.

const BASE = 'https://accept.paymob.com/api';

export interface PaymobConfig {
  apiKey: string;
  cardIntegrationId: number;
  walletIntegrationId: number;
  iframeId: string;
  hmacSecret: string;
}

/** Reads config from the environment. Returns null if anything required is unset — the
 *  caller treats that as "gateway pending activation", not an error. */
export function loadPaymobConfig(): PaymobConfig | null {
  const apiKey = Deno.env.get('PAYMOB_API_KEY');
  const cardIntegrationId = Deno.env.get('PAYMOB_CARD_INTEGRATION_ID');
  const walletIntegrationId = Deno.env.get('PAYMOB_WALLET_INTEGRATION_ID');
  const iframeId = Deno.env.get('PAYMOB_IFRAME_ID');
  const hmacSecret = Deno.env.get('PAYMOB_HMAC_SECRET');

  if (!apiKey || !cardIntegrationId || !walletIntegrationId || !iframeId || !hmacSecret) {
    return null;
  }
  return {
    apiKey,
    cardIntegrationId: Number(cardIntegrationId),
    walletIntegrationId: Number(walletIntegrationId),
    iframeId,
    hmacSecret,
  };
}

async function post(path: string, body: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Paymob ${path} failed (${res.status}): ${JSON.stringify(data).slice(0, 300)}`);
  }
  return data;
}

export async function paymobAuthenticate(apiKey: string): Promise<string> {
  const data = await post('/auth/tokens', { api_key: apiKey });
  return data.token as string;
}

/** amountCents must be an integer — Paymob works in the smallest currency unit. */
export async function paymobRegisterOrder(
  authToken: string,
  amountCents: number,
  merchantOrderId: string
): Promise<number> {
  const data = await post('/ecommerce/orders', {
    auth_token: authToken,
    delivery_needed: false,
    amount_cents: amountCents,
    currency: 'EGP',
    merchant_order_id: merchantOrderId,
    items: [],
  });
  return data.id as number;
}

export interface BillingData {
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  street: string;
  city: string;
  country: string;
}

export async function paymobPaymentKey(
  authToken: string,
  amountCents: number,
  paymobOrderId: number,
  integrationId: number,
  billing: BillingData
): Promise<string> {
  const data = await post('/acceptance/payment_keys', {
    auth_token: authToken,
    amount_cents: amountCents,
    expiration: 3600,
    order_id: paymobOrderId,
    billing_data: {
      ...billing,
      apartment: 'NA',
      floor: 'NA',
      building: 'NA',
      state: 'NA',
      postal_code: 'NA',
    },
    currency: 'EGP',
    integration_id: integrationId,
  });
  return data.token as string;
}

export function paymobIframeUrl(iframeId: string, paymentToken: string) {
  return `${BASE}/acceptance/iframes/${iframeId}?payment_token=${paymentToken}`;
}

/** Mobile wallet (Vodafone Cash etc.) pay-by-phone-number flow. Returns a redirect URL
 *  the customer completes the OTP prompt at. */
export async function paymobWalletPay(paymentToken: string, phoneNumber: string) {
  const data = await post('/acceptance/payments/pay', {
    source: { identifier: phoneNumber, subtype: 'WALLET' },
    payment_token: paymentToken,
  });
  return data.redirect_url as string;
}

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

function getPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[key];
    return undefined;
  }, obj);
}

/**
 * Recomputes Paymob's transaction-callback HMAC (SHA-512) over the exact, order-
 * sensitive field concatenation Paymob documents, and returns it as a lowercase hex
 * string for a constant-length comparison against the `hmac` query parameter. Getting
 * the field order or the flat-string coercion wrong here silently accepts forged
 * callbacks, so this only ever concatenates the field list Paymob's docs specify —
 * nothing derived or reordered.
 */
export async function computePaymobHmac(
  transaction: Record<string, unknown>,
  secret: string
): Promise<string> {
  const concatenated = HMAC_FIELD_ORDER.map((path) => {
    const v = getPath(transaction, path);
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

/** Constant-time-ish compare — avoids a naive === that short-circuits on first mismatch
 *  and could theoretically leak timing on how many leading hex chars matched. */
export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
