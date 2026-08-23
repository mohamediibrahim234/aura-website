'use client';

import { useMemo, useState } from 'react';
import { getDict, type Locale } from '@/lib/i18n';
import type { Product } from '@/lib/types';
import { colourStock, isSoldOut, stockFor } from '@/lib/shop';
import ProductCard from '@/components/ProductCard';
import Swatch from '@/components/Swatch';
import PageHeading from '@/components/PageHeading';
import Reveal from '@/components/Reveal';

type Tab = 'all' | 'hoodies' | 'tees';

/**
 * `products` comes from the server component (`page.tsx`), which reads Supabase with
 * ISR — this component just filters/renders, same as when it read from the Zustand
 * store. Filtering/sorting stays client-side: with a catalogue this size a round trip
 * per filter click would be slower and worse offline than filtering an already-fetched
 * array in memory.
 */
export default function ShopClient({ locale, products }: { locale: Locale; products: Product[] }) {
  const t = getDict(locale);

  const [tab, setTab] = useState<Tab>('all');
  const [colour, setColour] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [inStockOnly, setInStockOnly] = useState(false);

  // Derive filter options from live inventory so new admin categories/colours just work
  const allColours = useMemo(() => {
    const m = new Map<string, { id: string; nameEn: string; nameAr: string; hex: string }>();
    products.forEach((p) => p.colours.forEach((c) => m.set(c.id, c)));
    return [...m.values()];
  }, [products]);

  const allSizes = useMemo(() => {
    const m = new Map<string, string>();
    products.forEach((p) => p.sizes.forEach((s) => m.set(s.id, s.label)));
    return [...m.entries()].map(([id, label]) => ({ id, label }));
  }, [products]);

  const filtered = useMemo(
    () =>
      products.filter((p) => {
        if (tab !== 'all' && p.category !== tab) return false;
        if (colour && !p.colours.some((c) => c.id === colour)) return false;
        if (size && !p.sizes.some((s) => s.id === size)) return false;
        if (inStockOnly && isSoldOut(p)) return false;
        if (colour && size && stockFor(p, colour, size) === 0 && inStockOnly) return false;
        return true;
      }),
    [products, tab, colour, size, inStockOnly]
  );

  const hasFilters = tab !== 'all' || colour || size || inStockOnly;

  function clearAll() {
    setTab('all');
    setColour(null);
    setSize(null);
    setInStockOnly(false);
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'all', label: t.shop.all },
    { id: 'hoodies', label: t.shop.hoodies },
    { id: 'tees', label: t.shop.tees },
  ];

  return (
    <div className="container-aura pb-32">
      <PageHeading eyebrow={t.home.collectionEyebrow} title={t.shop.title} />

      <Reveal className="sticky top-[68px] z-40 -mx-6 mb-12 border-y border-bone/[0.08] bg-ink/85 px-6 py-4 backdrop-blur-md md:top-[76px] md:-mx-10 md:px-10">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          {/* category */}
          <div className="flex items-center gap-1">
            {tabs.map((x) => (
              <button
                key={x.id}
                onClick={() => setTab(x.id)}
                className={`px-3 py-2 text-[11px] uppercase tracking-wide2 transition-colors ${
                  tab === x.id ? 'text-brass' : 'text-bone-faint hover:text-bone'
                }`}
                aria-pressed={tab === x.id}
              >
                {x.label}
              </button>
            ))}
          </div>

          <span className="hidden h-4 w-px bg-bone/12 sm:block" />

          {/* colour */}
          <div className="flex items-center gap-3">
            <span className="text-[10px] uppercase tracking-wide2 text-bone-faint">
              {t.shop.colour}
            </span>
            <div className="flex items-center gap-2">
              {allColours.map((c) => (
                <Swatch
                  key={c.id}
                  hex={c.hex}
                  label={locale === 'ar' ? c.nameAr : c.nameEn}
                  selected={colour === c.id}
                  onClick={() => setColour(colour === c.id ? null : c.id)}
                />
              ))}
            </div>
          </div>

          <span className="hidden h-4 w-px bg-bone/12 sm:block" />

          {/* size */}
          <div className="flex items-center gap-3">
            <span className="text-[10px] uppercase tracking-wide2 text-bone-faint">
              {t.shop.size}
            </span>
            <div className="flex items-center gap-1">
              {allSizes.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSize(size === s.id ? null : s.id)}
                  aria-pressed={size === s.id}
                  className={`px-2 py-1 text-[11px] transition-colors ${
                    size === s.id ? 'text-brass' : 'text-bone-faint hover:text-bone'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-bone-faint transition-colors hover:text-bone">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="h-3 w-3 accent-[#C2A15C]"
            />
            {t.shop.inStock}
          </label>

          <div className="ms-auto flex items-center gap-5">
            <span className="text-[11px] text-bone-faint">
              {filtered.length} {t.shop.results}
            </span>
            {hasFilters && (
              <button
                onClick={clearAll}
                className="text-[11px] uppercase tracking-wide2 text-brass transition-opacity hover:opacity-70"
              >
                {t.shop.clear}
              </button>
            )}
          </div>
        </div>
      </Reveal>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-start gap-4 border border-bone/[0.08] px-8 py-20 text-start md:px-14 md:py-28">
          <p className="display text-[8vw] text-bone/70 md:text-[2.6rem]">{t.shop.empty}</p>
          <p className="text-[14px] text-bone-faint">{t.shop.emptyHint}</p>
          <button onClick={clearAll} className="btn-ghost mt-4">
            {t.shop.clear}
          </button>
        </div>
      ) : (
        <div
          key={`${tab}-${colour}-${size}-${inStockOnly}`}
          className="grid grid-cols-2 gap-x-5 gap-y-12 md:gap-x-8 lg:grid-cols-4"
        >
          {filtered.map((p, i) => (
            <ProductCard key={p.id} product={p} locale={locale} priority={i < 4} />
          ))}
        </div>
      )}
    </div>
  );
}
