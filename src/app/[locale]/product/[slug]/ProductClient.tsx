'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getDict, type Locale } from '@/lib/i18n';
import { useShop } from '@/store/useShop';
import { useCart } from '@/store/useCart';
import { colourStock, formatPrice, isSoldOut, stockFor } from '@/lib/shop';
import { toast } from '@/components/Toaster';
import ProductCard from '@/components/ProductCard';
import Swatch from '@/components/Swatch';
import Reveal from '@/components/Reveal';

export default function ProductClient({ locale, slug }: { locale: Locale; slug: string }) {
  const t = getDict(locale);
  const products = useShop((s) => s.products);
  const addNotify = useShop((s) => s.addNotify);
  const add = useCart((s) => s.add);

  const product = products.find((p) => p.slug === slug);

  const [colourId, setColourId] = useState(product?.colours[0]?.id ?? '');
  const [sizeId, setSizeId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [notify, setNotify] = useState('');
  const [notified, setNotified] = useState(false);
  const [touched, setTouched] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => setHydrated(true), []);

  const related = useMemo(
    () => products.filter((p) => p.slug !== slug && p.category === product?.category).slice(0, 4),
    [products, slug, product?.category]
  );

  // Admin-created products live in localStorage, which the server cannot see. Calling
  // notFound() before hydration would 404 every product added through the admin panel.
  if (!hydrated && !product) {
    return <div className="container-aura min-h-[60svh] pt-36" aria-busy />;
  }
  if (!product) notFound();

  const colour = product.colours.find((c) => c.id === colourId) ?? product.colours[0];
  const soldOut = isSoldOut(product);
  const available = sizeId ? stockFor(product, colour.id, sizeId) : 0;
  const canAdd = !soldOut && sizeId != null && available > 0;

  function handleAdd() {
    setTouched(true);
    if (!sizeId) return;
    if (!canAdd) return;
    add(product!.id, colour.id, sizeId, qty, available);
    toast({
      title: t.cart.added,
      sub: `${locale === 'ar' ? product!.nameAr : product!.nameEn} — ${
        product!.sizes.find((s) => s.id === sizeId)?.label
      }`,
      image: colour.image,
    });
    setQty(1);
  }

  function handleNotify(e: React.FormEvent) {
    e.preventDefault();
    if (!notify.trim()) return;
    addNotify({
      id: `${Date.now()}`,
      contact: notify.trim(),
      productId: product!.id,
      createdAt: new Date().toISOString(),
      source: 'restock',
    });
    setNotified(true);
    setNotify('');
  }

  return (
    <div className="container-aura pb-32 pt-28 md:pt-36">
      <nav className="mb-8 flex items-center gap-2 text-[11px] uppercase tracking-wide2 text-bone-faint">
        <Link href={`/${locale}/shop`} className="transition-colors hover:text-brass">
          {t.shop.title}
        </Link>
        <span aria-hidden>/</span>
        <span className="text-bone-dim">{locale === 'ar' ? product.nameAr : product.nameEn}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        {/* IMAGE — deliberately on a light card, per the commerce register */}
        <div className="lg:sticky lg:top-28 lg:self-start">
          <div className="card-paper aspect-[4/5]">
            <img
              src={colour.image}
              alt={`${locale === 'ar' ? product.nameAr : product.nameEn} — ${
                locale === 'ar' ? colour.nameAr : colour.nameEn
              }`}
              className={`h-full w-full object-contain p-8 md:p-14 ${
                soldOut ? 'opacity-45 grayscale' : ''
              }`}
            />
            {soldOut && (
              <span className="absolute start-5 top-5 bg-ink/90 px-3 py-1.5 text-[10px] uppercase tracking-wide2 text-bone">
                {t.product.soldOut}
              </span>
            )}
          </div>

          {product.colours.length > 1 && (
            <div className="mt-4 flex gap-3">
              {product.colours.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setColourId(c.id)}
                  aria-label={locale === 'ar' ? c.nameAr : c.nameEn}
                  aria-pressed={c.id === colour.id}
                  className={`card-paper h-20 w-20 border transition-colors ${
                    c.id === colour.id ? 'border-brass' : 'border-transparent hover:border-bone/30'
                  }`}
                >
                  <img src={c.image} alt="" className="h-full w-full object-contain p-2" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* DETAILS */}
        <div>
          <h1 className="display text-[10vw] text-bone sm:text-[7vw] lg:text-[3.4rem]">
            {locale === 'ar' ? product.nameAr : product.nameEn}
          </h1>
          <p
            className="mt-2 text-[15px] text-bone-faint"
            dir={locale === 'ar' ? 'ltr' : 'rtl'}
            lang={locale === 'ar' ? 'en' : 'ar'}
          >
            {locale === 'ar' ? product.nameEn : product.nameAr}
          </p>

          <p className="mt-6 font-display text-[26px] text-brass">
            {formatPrice(product.price, locale)}
          </p>

          <p className="mt-8 max-w-md text-[14px] leading-[1.85] text-bone-dim">
            {locale === 'ar' ? product.descAr : product.descEn}
          </p>

          {/* colour */}
          <div className="mt-10">
            <p className="eyebrow mb-4">
              {t.product.selectColour} —{' '}
              <span className="text-bone-dim">
                {locale === 'ar' ? colour.nameAr : colour.nameEn}
              </span>
            </p>
            <div className="flex items-center gap-3">
              {product.colours.map((c) => (
                <Swatch
                  key={c.id}
                  hex={c.hex}
                  label={locale === 'ar' ? c.nameAr : c.nameEn}
                  selected={c.id === colour.id}
                  soldOut={colourStock(product, c.id) === 0}
                  size="lg"
                  onClick={() => setColourId(c.id)}
                />
              ))}
            </div>
          </div>

          {/* size — circular pills */}
          <div className="mt-9">
            <div className="mb-4 flex items-center justify-between">
              <p className="eyebrow">{t.product.selectSize}</p>
              <button className="text-[11px] text-bone-faint underline underline-offset-4 transition-colors hover:text-bone">
                {t.product.sizeGuide}
              </button>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {product.sizes.map((s) => {
                const n = stockFor(product, colour.id, s.id);
                const disabled = n === 0;
                return (
                  <button
                    key={s.id}
                    disabled={disabled}
                    onClick={() => {
                      setSizeId(s.id);
                      setQty(1);
                    }}
                    aria-pressed={sizeId === s.id}
                    className={`relative flex h-12 w-12 items-center justify-center rounded-full border text-[13px] transition-colors duration-300 ${
                      sizeId === s.id
                        ? 'border-brass bg-brass text-ink'
                        : disabled
                          ? 'cursor-not-allowed border-bone/10 text-bone-faint/40'
                          : 'border-bone/25 text-bone hover:border-brass hover:text-brass'
                    }`}
                  >
                    {s.label}
                    {disabled && (
                      <span
                        aria-hidden
                        className="absolute inset-x-1 top-1/2 h-px -rotate-45 bg-bone/25"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {touched && !sizeId && (
              <p className="mt-3 text-[12px] text-brass">{t.product.pickSizeFirst}</p>
            )}
            {sizeId && available > 0 && available <= 3 && (
              <p className="mt-3 text-[12px] text-brass">
                {t.product.lowStock} — {available}
              </p>
            )}
          </div>

          {/* qty + add */}
          {!soldOut ? (
            <div className="mt-9 flex flex-col gap-4 sm:flex-row sm:items-stretch">
              <div className="flex items-center border border-bone/20">
                <button
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="h-14 w-12 text-bone-dim transition-colors hover:text-brass"
                  aria-label="-"
                >
                  −
                </button>
                <span className="w-10 text-center text-[15px] tabular-nums">{qty}</span>
                <button
                  onClick={() => setQty((q) => Math.min(available || 1, q + 1))}
                  disabled={!sizeId || qty >= available}
                  className="h-14 w-12 text-bone-dim transition-colors hover:text-brass disabled:opacity-30"
                  aria-label="+"
                >
                  +
                </button>
              </div>

              <button onClick={handleAdd} disabled={!!sizeId && !canAdd} className="btn-brass flex-1">
                {t.product.addToCart}
              </button>
            </div>
          ) : (
            <div className="mt-9 border border-brass/25 p-6">
              <p className="mb-1 text-[13px] uppercase tracking-wide2 text-brass">
                {t.product.soldOut}
              </p>
              <p className="mb-5 text-[13px] text-bone-dim">{t.product.notifyMe}</p>
              {notified ? (
                <p className="text-[14px] text-brass">{t.product.notifyDone}</p>
              ) : (
                <form onSubmit={handleNotify} className="flex items-end gap-3">
                  <input
                    value={notify}
                    onChange={(e) => setNotify(e.target.value)}
                    placeholder={t.product.notifyPlaceholder}
                    className="field flex-1"
                    aria-label={t.product.notifyPlaceholder}
                  />
                  <button type="submit" className="btn-ghost !px-6 !py-3">
                    {t.product.notifySubmit}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* accordions */}
          <div className="mt-12 border-t border-bone/[0.08]">
            {[
              { k: t.product.details, v: locale === 'ar' ? product.descAr : product.descEn },
              { k: t.product.care, v: t.product.careBody },
              { k: t.product.shipping, v: t.product.shippingBody },
            ].map((row) => (
              <details key={row.k} className="group border-b border-bone/[0.08]">
                <summary className="flex cursor-pointer list-none items-center justify-between py-5 text-[12px] uppercase tracking-wide2 text-bone transition-colors hover:text-brass">
                  {row.k}
                  <span className="text-brass transition-transform duration-300 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="pb-6 text-[14px] leading-[1.85] text-bone-dim">{row.v}</p>
              </details>
            ))}
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-32">
          <h2 className="display mb-10 text-[9vw] text-bone sm:text-[6vw] md:text-[2.8rem]">
            {t.product.related}
          </h2>
          <Reveal stagger className="grid grid-cols-2 gap-x-5 gap-y-12 md:gap-x-8 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} locale={locale} />
            ))}
          </Reveal>
        </section>
      )}
    </div>
  );
}
