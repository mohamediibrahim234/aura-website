'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getDict, type Locale } from '@/lib/i18n';
import { useCart } from '@/store/useCart';
import { useShop } from '@/store/useShop';
import { formatPrice, isValidEgyptPhone, isValidEmail, resolveLines, shippingFor } from '@/lib/shop';
import { checkCoupon } from '@/lib/couponClient';
import { GOVERNORATES } from '@/lib/seed';
import type { PaymentMethod, Product } from '@/lib/types';
import PageHeading from '@/components/PageHeading';
import { OrderSummary } from '../cart/CartClient';

type Errors = Partial<Record<string, string>>;

/** Module scope on purpose: declaring this inside the page component would create a new
 *  component type each render, remounting the input and dropping focus on every keystroke. */
function Field({
  id,
  label,
  value,
  onChange,
  error,
  type = 'text',
  placeholder,
  className = '',
  inputMode,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  error?: string;
  type?: string;
  placeholder?: string;
  className?: string;
  inputMode?: 'text' | 'numeric' | 'tel' | 'email';
}) {
  return (
    <div className={className} data-err={error ? '1' : undefined}>
      <label htmlFor={id} className="eyebrow !text-bone-faint">
        {label}
      </label>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-invalid={!!error}
        className={`field mt-2 ${error ? '!border-brass' : ''}`}
      />
      {error && <p className="mt-2 text-[12px] text-brass">{error}</p>}
    </div>
  );
}

/** `products` comes from the server component — same Supabase/ISR pattern as the shop
 *  grid and cart page. */
export default function CheckoutClient({ locale, products }: { locale: Locale; products: Product[] }) {
  const t = getDict(locale);
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { lines, couponCode, clear } = useCart();
  const user = useShop((s) => s.user);
  const addMyOrderNumber = useShop((s) => s.addMyOrderNumber);

  const [payment, setPayment] = useState<PaymentMethod>('visa');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [f, setF] = useState({
    fullName: '',
    phone: '',
    email: '',
    governorate: '',
    city: '',
    street: '',
    notes: '',
    cardName: '',
    cardNumber: '',
    cardExpiry: '',
    cardCvc: '',
    vodafoneNumber: '',
  });

  useEffect(() => {
    if (user) setF((s) => ({ ...s, fullName: s.fullName || user.name, email: s.email || user.email }));
  }, [user]);

  const resolved = resolveLines(lines, products);
  const subtotal = resolved.reduce((a, r) => a + r.lineTotal, 0);

  // Live-checked against the DB, same pattern and same reason as the cart page: there is
  // no anon-readable coupons table, and a stored code could have changed since it was
  // applied. This only ever affects what's SHOWN here — /api/checkout re-validates the
  // code itself and is the number that actually gets charged.
  const [discount, setDiscount] = useState(0);
  useEffect(() => {
    if (!couponCode) {
      setDiscount(0);
      return;
    }
    let cancelled = false;
    checkCoupon(couponCode, subtotal).then((r) => {
      if (!cancelled) setDiscount(r.error ? 0 : r.discount);
    });
    return () => {
      cancelled = true;
    };
  }, [couponCode, subtotal]);

  const shipping = shippingFor(subtotal - discount);
  const total = subtotal - discount + shipping;

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setF((s) => ({ ...s, [k]: e.target.value }));
    setErrors((s) => ({ ...s, [k]: undefined }));
  };

  function validate(): boolean {
    const e: Errors = {};
    if (!f.fullName.trim()) e.fullName = t.checkout.required;
    if (!f.phone.trim()) e.phone = t.checkout.required;
    else if (!isValidEgyptPhone(f.phone)) e.phone = t.checkout.invalidPhone;
    if (!f.email.trim()) e.email = t.checkout.required;
    else if (!isValidEmail(f.email)) e.email = t.checkout.invalidEmail;
    if (!f.governorate) e.governorate = t.checkout.required;
    if (!f.city.trim()) e.city = t.checkout.required;
    if (!f.street.trim()) e.street = t.checkout.required;

    if (payment === 'visa') {
      if (!f.cardName.trim()) e.cardName = t.checkout.required;
      const digits = f.cardNumber.replace(/\s/g, '');
      if (!/^\d{13,19}$/.test(digits)) e.cardNumber = t.checkout.required;
      if (!/^\d{2}\s?\/\s?\d{2}$/.test(f.cardExpiry)) e.cardExpiry = t.checkout.required;
      if (!/^\d{3,4}$/.test(f.cardCvc)) e.cardCvc = t.checkout.required;
    } else {
      if (!isValidEgyptPhone(f.vodafoneNumber)) e.vodafoneNumber = t.checkout.invalidPhone;
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) {
      document.querySelector('[data-err="1"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSubmitting(true);
    setSubmitError(null);

    const gov = GOVERNORATES.find((g) => g.en === f.governorate);

    // The server rebuilds price, stock, and the coupon discount from the database — see
    // /api/checkout and place_order() in supabase/migrations/0001_init.sql. Nothing here
    // is trusted for what actually gets charged; this is only the cart selection.
    let res: Response;
    try {
      res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: lines.map((l) => ({
            productId: l.productId,
            colourId: l.colourId,
            sizeId: l.sizeId,
            qty: l.qty,
          })),
          couponCode: couponCode || null,
          paymentMethod: payment,
          cardLast4: payment === 'visa' ? f.cardNumber.replace(/\s/g, '').slice(-4) : null,
          vodafoneNumber: payment === 'vodafone' ? f.vodafoneNumber : null,
          fullName: f.fullName,
          phone: f.phone,
          email: f.email || null,
          governorate: locale === 'ar' && gov ? gov.ar : f.governorate,
          city: f.city,
          street: f.street,
          notes: f.notes || null,
        }),
      });
    } catch {
      setSubmitting(false);
      setSubmitError(t.checkout.orderFailed);
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setSubmitting(false);
      setSubmitError(data.error || t.checkout.orderFailed);
      return;
    }

    addMyOrderNumber(data.orderNumber);
    clear();

    // Notify the admin. Deliberately not awaited into the success path and never allowed
    // to throw — the order is already placed, so a mail problem must not block the
    // customer's confirmation page.
    fetch('/api/orders/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: data.orderNumber,
        createdAt: new Date().toISOString(),
        subtotal,
        discount,
        shipping,
        total: data.total ?? total,
        currency: 'EGP',
        payment: payment === 'visa' ? 'Visa (card)' : 'Vodafone Cash',
        customer: {
          name: f.fullName,
          phone: f.phone,
          email: f.email || undefined,
          governorate: gov ? gov.en : f.governorate,
          city: f.city,
          street: f.street,
          notes: f.notes || undefined,
        },
        items: resolved.map((r) => ({
          name: r.product.nameEn,
          colour: r.colour.nameEn,
          size: r.size.label,
          qty: r.line.qty,
          price: r.product.price,
        })),
      }),
    }).catch(() => {});

    // A real, configured Paymob gateway hands back a checkout URL (card iframe or
    // wallet OTP redirect) — send the customer there to actually pay. Unset/pending
    // gateway secrets, or the Edge Function being unreachable, both fall back to
    // today's demo behavior: straight to the confirmation page, order left `pending`
    // for an admin to mark paid manually.
    if (data.checkoutUrl && !data.paymentPending) {
      window.location.href = data.checkoutUrl;
      return;
    }
    router.push(`/${locale}/order/${data.orderNumber}`);
  }

  if (!mounted) {
    return (
      <div className="container-aura pb-32">
        <PageHeading title={t.checkout.title} />
      </div>
    );
  }

  if (resolved.length === 0) {
    return (
      <div className="container-aura pb-32">
        <PageHeading title={t.checkout.title} />
        <div className="flex flex-col items-start gap-5 border border-bone/[0.08] px-8 py-20 md:px-16">
          <p className="display text-[8vw] text-bone/70 md:text-[2.6rem]">{t.cart.empty}</p>
          <Link href={`/${locale}/shop`} className="btn-brass mt-2">
            {t.cart.emptyCta}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-aura pb-32">
      <PageHeading title={t.checkout.title} />

      <form onSubmit={placeOrder} className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7 xl:col-span-8">
          {!user && (
            <p className="mb-8 border border-bone/[0.1] px-5 py-4 text-[13px] text-bone-dim">
              {t.checkout.guestNote}{' '}
              <Link href={`/${locale}/login`} className="text-brass underline underline-offset-4">
                {t.auth.login}
              </Link>
            </p>
          )}

          <h2 className="eyebrow mb-8">{t.checkout.shippingInfo}</h2>

          <div className="grid gap-7 sm:grid-cols-2">
            <Field id="fullName"
                  error={errors.fullName} label={t.checkout.fullName} value={f.fullName} onChange={set('fullName')} />
            <Field
              id="phone"
                  error={errors.phone}
              label={t.checkout.phone}
              value={f.phone}
              onChange={set('phone')}
              inputMode="tel"
              placeholder="01X XXXX XXXX"
            />
            <Field
              id="email"
                  error={errors.email}
              label={t.checkout.email}
              value={f.email}
              onChange={set('email')}
              type="email"
              inputMode="email"
              className="sm:col-span-2"
            />

            <div data-err={errors.governorate ? '1' : undefined}>
              <label htmlFor="governorate" className="eyebrow !text-bone-faint">
                {t.checkout.governorate}
              </label>
              <select
                id="governorate"
                value={f.governorate}
                onChange={set('governorate')}
                aria-invalid={!!errors.governorate}
                className={`field mt-2 [&>option]:bg-ink-700 ${errors.governorate ? '!border-brass' : ''}`}
              >
                <option value="">{t.checkout.selectGovernorate}</option>
                {GOVERNORATES.map((g) => (
                  <option key={g.en} value={g.en}>
                    {locale === 'ar' ? g.ar : g.en}
                  </option>
                ))}
              </select>
              {errors.governorate && <p className="mt-2 text-[12px] text-brass">{errors.governorate}</p>}
            </div>

            <Field id="city"
                  error={errors.city} label={t.checkout.city} value={f.city} onChange={set('city')} />
            <Field
              id="street"
                  error={errors.street}
              label={t.checkout.street}
              value={f.street}
              onChange={set('street')}
              className="sm:col-span-2"
            />

            <div className="sm:col-span-2">
              <label htmlFor="notes" className="eyebrow !text-bone-faint">
                {t.checkout.notes}
              </label>
              <textarea
                id="notes"
                value={f.notes}
                onChange={set('notes')}
                rows={2}
                className="field mt-2 resize-none"
              />
            </div>
          </div>

          {/* PAYMENT */}
          <h2 className="eyebrow mb-6 mt-14">{t.checkout.payment}</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                { id: 'visa', label: t.checkout.visa, sub: t.checkout.visaSub },
                { id: 'vodafone', label: t.checkout.vodafone, sub: t.checkout.vodafoneSub },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPayment(m.id)}
                aria-pressed={payment === m.id}
                className={`border px-6 py-5 text-start transition-colors duration-300 ${
                  payment === m.id
                    ? 'border-brass bg-brass/[0.06]'
                    : 'border-bone/[0.12] hover:border-bone/30'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      payment === m.id ? 'border-brass' : 'border-bone/30'
                    }`}
                  >
                    {payment === m.id && <span className="h-2 w-2 rounded-full bg-brass" />}
                  </span>
                  <span className="text-[14px] text-bone">{m.label}</span>
                </span>
                <span className="mt-2 block ps-7 text-[12px] text-bone-faint">{m.sub}</span>
              </button>
            ))}
          </div>

          <div className="mt-8">
            {payment === 'visa' ? (
              <div className="grid gap-7 sm:grid-cols-2">
                <Field
                  id="cardName"
                  error={errors.cardName}
                  label={t.checkout.cardName}
                  value={f.cardName}
                  onChange={set('cardName')}
                  className="sm:col-span-2"
                />
                <Field
                  id="cardNumber"
                  error={errors.cardNumber}
                  label={t.checkout.cardNumber}
                  value={f.cardNumber}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, '').slice(0, 19);
                    setF((s) => ({ ...s, cardNumber: v.replace(/(.{4})/g, '$1 ').trim() }));
                    setErrors((s) => ({ ...s, cardNumber: undefined }));
                  }}
                  inputMode="numeric"
                  placeholder="0000 0000 0000 0000"
                  className="sm:col-span-2"
                />
                <Field
                  id="cardExpiry"
                  error={errors.cardExpiry}
                  label={t.checkout.cardExpiry}
                  value={f.cardExpiry}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, '').slice(0, 4);
                    setF((s) => ({
                      ...s,
                      cardExpiry: v.length > 2 ? `${v.slice(0, 2)} / ${v.slice(2)}` : v,
                    }));
                    setErrors((s) => ({ ...s, cardExpiry: undefined }));
                  }}
                  inputMode="numeric"
                  placeholder="MM / YY"
                />
                <Field
                  id="cardCvc"
                  error={errors.cardCvc}
                  label={t.checkout.cardCvc}
                  value={f.cardCvc}
                  onChange={(e) => {
                    setF((s) => ({ ...s, cardCvc: e.target.value.replace(/\D/g, '').slice(0, 4) }));
                    setErrors((s) => ({ ...s, cardCvc: undefined }));
                  }}
                  inputMode="numeric"
                  placeholder="123"
                />
              </div>
            ) : (
              <Field
                id="vodafoneNumber"
                  error={errors.vodafoneNumber}
                label={t.checkout.vodafoneNumber}
                value={f.vodafoneNumber}
                onChange={set('vodafoneNumber')}
                inputMode="tel"
                placeholder="01X XXXX XXXX"
                className="max-w-sm"
              />
            )}

            <p className="mt-6 text-[12px] text-bone-faint">{t.checkout.secure}</p>
          </div>
        </div>

        {/* STICKY SUMMARY */}
        <div className="lg:col-span-5 xl:col-span-4">
          <div className="lg:sticky lg:top-28">
            <ul className="mb-6 space-y-4">
              {resolved.map((r) => (
                <li key={r.line.key} className="flex items-center gap-4">
                  <span className="card-paper relative h-16 w-14 shrink-0">
                    <img src={r.colour.image} alt="" className="h-full w-full object-contain p-1.5" />
                    <span className="absolute -end-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-brass px-1 text-[10px] font-semibold text-ink">
                      {r.line.qty}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] text-bone">
                      {locale === 'ar' ? r.product.nameAr : r.product.nameEn}
                    </span>
                    <span className="block text-[11px] text-bone-faint">
                      {locale === 'ar' ? r.colour.nameAr : r.colour.nameEn} · {r.size.label}
                    </span>
                  </span>
                  <span className="shrink-0 text-[13px] text-bone-dim">
                    {formatPrice(r.lineTotal, locale)}
                  </span>
                </li>
              ))}
            </ul>

            <OrderSummary
              locale={locale}
              subtotal={subtotal}
              discount={discount}
              shipping={shipping}
              total={total}
            >
              {submitError && (
                <p role="alert" className="mt-5 text-[13px] leading-relaxed text-brass">
                  {submitError}
                </p>
              )}
              <button type="submit" disabled={submitting} className="btn-brass mt-7 w-full">
                {submitting ? t.checkout.placing : t.checkout.placeOrder}
              </button>
            </OrderSummary>
          </div>
        </div>
      </form>
    </div>
  );
}
