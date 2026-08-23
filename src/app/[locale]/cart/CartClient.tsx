'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getDict, type Locale } from '@/lib/i18n';
import type { Product } from '@/lib/types';
import { useCart } from '@/store/useCart';
import { formatPrice, resolveLines, shippingFor, type CouponError } from '@/lib/shop';
import { checkCoupon, type CouponCheck } from '@/lib/couponClient';
import { FREE_SHIPPING_OVER } from '@/lib/seed';
import PageHeading from '@/components/PageHeading';

export function OrderSummary({
  locale,
  subtotal,
  discount,
  shipping,
  total,
  children,
}: {
  locale: Locale;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  children?: React.ReactNode;
}) {
  const t = getDict(locale);
  const rows = [
    { k: t.cart.subtotal, v: formatPrice(subtotal, locale) },
    ...(discount > 0 ? [{ k: t.cart.discount, v: `− ${formatPrice(discount, locale)}`, accent: true }] : []),
    { k: t.cart.shipping, v: shipping === 0 ? t.cart.free : formatPrice(shipping, locale) },
  ];

  return (
    <div className="border border-bone/[0.1] p-7 md:p-8">
      <h2 className="eyebrow mb-7">{t.cart.summary}</h2>
      <dl className="space-y-4">
        {rows.map((r) => (
          <div key={r.k} className="flex items-baseline justify-between gap-4 text-[14px]">
            <dt className="text-bone-dim">{r.k}</dt>
            <dd className={r.accent ? 'text-brass' : 'text-bone'}>{r.v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-7 flex items-baseline justify-between border-t border-bone/[0.1] pt-6">
        <span className="text-[12px] uppercase tracking-wide2 text-bone-dim">{t.cart.total}</span>
        <span className="font-display text-[24px] text-brass">{formatPrice(total, locale)}</span>
      </div>
      {children}
    </div>
  );
}

/**
 * `products` comes from the server component (Supabase, ISR — same pattern as the shop
 * grid). Coupons do NOT: there is no anon-readable coupons table by design (see
 * supabase/migrations/0001_init.sql), so a code is checked one at a time against
 * /api/coupons/validate rather than the whole table being fetched into the page.
 */
export default function CartClient({ locale, products }: { locale: Locale; products: Product[] }) {
  const t = getDict(locale);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { lines, setQty, remove, couponCode, setCoupon } = useCart();

  const [code, setCode] = useState('');
  // Silent: re-checks a coupon persisted from a previous visit (useCart is
  // localStorage-backed) against the live table, since it could since have expired,
  // been deactivated, or hit its usage limit. Only ever affects the discount shown —
  // never surfaces an error message on its own, matching the original behavior of
  // silently dropping a stale coupon rather than greeting a returning visitor with one.
  const [live, setLive] = useState<CouponCheck | null>(null);
  // Set only by an explicit `apply()` submit — this is what couponMsg reads.
  const [submitErr, setSubmitErr] = useState<CouponError>(null);

  const resolved = resolveLines(lines, products);
  const subtotal = resolved.reduce((a, r) => a + r.lineTotal, 0);

  useEffect(() => {
    if (!couponCode) {
      setLive(null);
      return;
    }
    let cancelled = false;
    checkCoupon(couponCode, subtotal).then((r) => {
      if (!cancelled) setLive(r);
    });
    return () => {
      cancelled = true;
    };
  }, [couponCode, subtotal]);

  const discount = live?.error ? 0 : (live?.discount ?? 0);
  const shipping = shippingFor(subtotal - discount);
  const total = subtotal - discount + shipping;
  const applied = live && !live.error ? { code: live.code! } : null;

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    const r = await checkCoupon(code, subtotal);
    setSubmitErr(r.error);
    if (!r.error && r.code) {
      setLive(r);
      setCoupon(r.code);
      setCode('');
    }
  }

  const couponMsg =
    submitErr === 'invalid'
      ? t.cart.couponInvalid
      : submitErr === 'expired'
        ? t.cart.couponExpired
        : submitErr === 'usedUp'
          ? t.cart.couponUsedUp
          : null;

  if (!mounted) {
    return (
      <div className="container-aura pb-32">
        <PageHeading title={t.cart.title} />
      </div>
    );
  }

  if (resolved.length === 0) {
    return (
      <div className="container-aura pb-32">
        <PageHeading title={t.cart.title} />
        <div className="flex flex-col items-start gap-5 border border-bone/[0.08] px-8 py-20 md:px-16 md:py-28">
          <p className="display text-[9vw] text-bone/70 md:text-[3rem]">{t.cart.empty}</p>
          <p className="text-[14px] text-bone-faint">{t.cart.emptyHint}</p>
          <Link href={`/${locale}/shop`} className="btn-brass mt-4">
            {t.cart.emptyCta}
          </Link>
        </div>
      </div>
    );
  }

  const toFree = FREE_SHIPPING_OVER - (subtotal - discount);

  return (
    <div className="container-aura pb-32">
      <PageHeading title={t.cart.title} />

      <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7 xl:col-span-8">
          <ul className="border-t border-bone/[0.1]">
            {resolved.map((r) => (
              <li
                key={r.line.key}
                className="flex gap-5 border-b border-bone/[0.1] py-6 md:gap-7 md:py-7"
              >
                <Link
                  href={`/${locale}/product/${r.product.slug}`}
                  className="card-paper h-28 w-24 shrink-0 md:h-32 md:w-28"
                >
                  <img src={r.colour.image} alt="" className="h-full w-full object-contain p-2" />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <Link
                          href={`/${locale}/product/${r.product.slug}`}
                          className="block truncate text-[15px] text-bone transition-colors hover:text-brass"
                        >
                          {locale === 'ar' ? r.product.nameAr : r.product.nameEn}
                        </Link>
                        <p className="mt-1 text-[12px] text-bone-faint">
                          {locale === 'ar' ? r.colour.nameAr : r.colour.nameEn} · {t.cart.size}{' '}
                          {r.size.label}
                        </p>
                      </div>
                      <p className="shrink-0 text-[15px] text-brass">
                        {formatPrice(r.lineTotal, locale)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-4">
                    <div className="flex items-center border border-bone/20">
                      <button
                        onClick={() => setQty(r.line.key, r.line.qty - 1, r.max)}
                        className="h-9 w-9 text-bone-dim transition-colors hover:text-brass"
                        aria-label="-"
                      >
                        −
                      </button>
                      <span className="w-8 text-center text-[13px] tabular-nums">{r.line.qty}</span>
                      <button
                        onClick={() => setQty(r.line.key, r.line.qty + 1, r.max)}
                        disabled={r.line.qty >= r.max}
                        className="h-9 w-9 text-bone-dim transition-colors hover:text-brass disabled:opacity-30"
                        aria-label="+"
                      >
                        +
                      </button>
                    </div>

                    <button
                      onClick={() => remove(r.line.key)}
                      className="text-[11px] uppercase tracking-wide2 text-bone-faint transition-colors hover:text-brass"
                    >
                      {t.cart.remove}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <Link
            href={`/${locale}/shop`}
            className="link-underline mt-8 inline-block text-[11px] uppercase tracking-wide2 text-bone-dim"
          >
            {t.cart.continue}
          </Link>
        </div>

        <div className="lg:col-span-5 xl:col-span-4">
          <div className="lg:sticky lg:top-28">
            <form onSubmit={apply} className="mb-6">
              <label htmlFor="coupon" className="eyebrow">
                {t.cart.coupon}
              </label>
              <div className="mt-3 flex items-center gap-3">
                <input
                  id="coupon"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setSubmitErr(null);
                  }}
                  placeholder="AURA10"
                  className="field flex-1 uppercase"
                />
                <button type="submit" className="btn-ghost !px-6 !py-3">
                  {t.cart.apply}
                </button>
              </div>
              {couponMsg && <p className="mt-3 text-[12px] text-brass">{couponMsg}</p>}
              {applied && (
                <p className="mt-3 flex items-center gap-3 text-[12px] text-brass">
                  {t.cart.couponApplied}: {applied.code}
                  <button
                    type="button"
                    onClick={() => setCoupon(null)}
                    className="text-bone-faint underline underline-offset-2"
                  >
                    {t.cart.remove}
                  </button>
                </p>
              )}
            </form>

            <OrderSummary
              locale={locale}
              subtotal={subtotal}
              discount={discount}
              shipping={shipping}
              total={total}
            >
              {toFree > 0 && (
                <p className="mt-5 text-[12px] leading-relaxed text-bone-faint">
                  {locale === 'ar'
                    ? `أضف ${formatPrice(toFree, locale)} للحصول على شحن مجاني.`
                    : `Add ${formatPrice(toFree, locale)} for free shipping.`}
                </p>
              )}
              <Link href={`/${locale}/checkout`} className="btn-brass mt-7 w-full">
                {t.cart.checkout}
              </Link>
            </OrderSummary>
          </div>
        </div>
      </div>
    </div>
  );
}
