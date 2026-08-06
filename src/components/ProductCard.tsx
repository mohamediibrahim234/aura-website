'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import type { Product } from '@/lib/types';
import { getDict, type Locale } from '@/lib/i18n';
import { formatPrice, isSoldOut, colourStock } from '@/lib/shop';
import Swatch from './Swatch';

export default function ProductCard({
  product,
  locale,
  priority = false,
}: {
  product: Product;
  locale: Locale;
  priority?: boolean;
}) {
  const t = getDict(locale);
  const cardRef = useRef<HTMLDivElement>(null);
  // Track the id and resolve against the live product. Copying the colour object into
  // state pins it to first render, so admin edits (and the store rehydrating from
  // localStorage) would never reach the card.
  const [colourId, setColourId] = useState<string | null>(null);
  const colour = product.colours.find((c) => c.id === colourId) ?? product.colours[0];
  const soldOut = isSoldOut(product);

  // 3D tilt — transform only, so it stays on the compositor
  function onMove(e: React.MouseEvent) {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateY(${px * 7}deg) rotateX(${-py * 7}deg) translateY(-6px)`;
  }
  function onLeave() {
    const el = cardRef.current;
    if (el) el.style.transform = '';
  }

  return (
    <article className="group">
      <Link href={`/${locale}/product/${product.slug}`} className="block">
        <div
          ref={cardRef}
          onMouseMove={onMove}
          onMouseLeave={onLeave}
          className="card-paper aspect-[4/5] transition-transform duration-500 ease-expo will-change-transform"
        >
          <img
            src={colour.image}
            alt={`${locale === 'ar' ? product.nameAr : product.nameEn} — ${
              locale === 'ar' ? colour.nameAr : colour.nameEn
            }`}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            className={`h-full w-full object-contain p-7 transition-[transform,opacity] duration-700 ease-expo group-hover:scale-[1.045] md:p-9 ${
              soldOut ? 'opacity-45 grayscale' : ''
            }`}
          />

          {soldOut && (
            <span className="absolute start-4 top-4 bg-ink/90 px-3 py-1.5 text-[10px] uppercase tracking-wide2 text-bone">
              {t.product.soldOut}
            </span>
          )}
        </div>
      </Link>

      <div className="mt-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          {/* Explicit dir on each: without it the Latin name truncates with the ellipsis
              on the wrong side when the page is RTL. */}
          <Link href={`/${locale}/product/${product.slug}`}>
            <h3 className="truncate font-body text-[14px] font-medium text-bone" dir="ltr" lang="en">
              {product.nameEn}
            </h3>
          </Link>
          <p className="truncate font-body text-[12px] text-bone-faint" dir="rtl" lang="ar">
            {product.nameAr}
          </p>
        </div>
        <p className="shrink-0 font-body text-[14px] text-brass">
          {formatPrice(product.price, locale)}
        </p>
      </div>

      {product.colours.length > 1 && (
        <div className="mt-3 flex items-center gap-2">
          {product.colours.map((c) => (
            <Swatch
              key={c.id}
              hex={c.hex}
              label={locale === 'ar' ? c.nameAr : c.nameEn}
              selected={colour.id === c.id}
              soldOut={colourStock(product, c.id) === 0}
              onClick={() => setColourId(c.id)}
            />
          ))}
        </div>
      )}
    </article>
  );
}
