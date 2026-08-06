'use client';

import Link from 'next/link';
import { getDict, type Locale } from '@/lib/i18n';
import { useShop } from '@/store/useShop';
import ProductCard from '../ProductCard';
import Reveal from '../Reveal';

export default function CollectionPreview({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const products = useShop((s) => s.products);
  const featured = products.filter((p) => p.featured).slice(0, 4);

  return (
    <section className="container-aura py-28 md:py-40">
      <div className="mb-14 flex flex-col gap-6 md:mb-20 md:flex-row md:items-end md:justify-between">
        <Reveal>
          <p className="eyebrow mb-6">{t.home.collectionEyebrow}</p>
          <h2 className="display text-[15vw] text-bone sm:text-[11vw] md:text-[6.4vw] lg:text-[5.6rem]">
            {t.home.collectionTitle}
          </h2>
        </Reveal>
        <Reveal delay={0.1} className="md:pb-4">
          <p className="max-w-xs text-[14px] leading-relaxed text-bone-dim">
            {t.home.collectionSub}
          </p>
          <Link
            href={`/${locale}/shop`}
            className="link-underline mt-5 inline-block text-[11px] uppercase tracking-wide2 text-brass"
          >
            {t.home.viewAll}
          </Link>
        </Reveal>
      </div>

      <Reveal stagger className="grid grid-cols-2 gap-x-5 gap-y-12 md:gap-x-8 lg:grid-cols-4">
        {featured.map((p, i) => (
          <div key={p.id} className={i % 2 === 1 ? 'lg:mt-16' : ''}>
            <ProductCard product={p} locale={locale} priority={i < 2} />
          </div>
        ))}
      </Reveal>
    </section>
  );
}
