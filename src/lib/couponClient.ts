'use client';

import type { CouponError } from './shop';

export interface CouponCheck {
  code: string | null;
  error: CouponError;
  discount: number;
}

/**
 * Checks one coupon code against `/api/coupons/validate` (live DB, not a locally-held
 * list — see that route for why). Used by both the cart page (showing the applied
 * discount) and checkout (the same, before the real charge is computed server-side).
 */
export async function checkCoupon(code: string, subtotal: number): Promise<CouponCheck> {
  try {
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, subtotal }),
    });
    const data = await res.json();
    if (!data.ok) return { code: null, error: (data.error as CouponError) ?? 'invalid', discount: 0 };
    return { code: data.code, error: null, discount: data.discount };
  } catch {
    return { code: null, error: 'invalid', discount: 0 };
  }
}
