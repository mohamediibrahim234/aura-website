import type { Metadata } from 'next';
import { isLocale, type Locale } from '@/lib/i18n';
import { seedProducts } from '@/lib/seed';
import ProductClient from './ProductClient';

export function generateStaticParams() {
  return seedProducts.flatMap((p) =>
    ['en', 'ar'].map((locale) => ({ locale, slug: p.slug }))
  );
}

export function generateMetadata({
  params,
}: {
  params: { locale: string; slug: string };
}): Metadata {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  const p = seedProducts.find((x) => x.slug === params.slug);
  if (!p) return { title: 'Not found' };
  const isAr = locale === 'ar';
  return {
    title: isAr ? p.nameAr : p.nameEn,
    description: (isAr ? p.descAr : p.descEn).slice(0, 155),
    alternates: { canonical: `/${locale}/product/${p.slug}` },
    openGraph: {
      title: isAr ? p.nameAr : p.nameEn,
      images: [{ url: p.colours[0].image }],
    },
  };
}

export default function ProductPage({ params }: { params: { locale: string; slug: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return <ProductClient locale={locale} slug={params.slug} />;
}
