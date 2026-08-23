import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n';
import { anonClient } from '@/lib/supabase/server';
import { PRODUCT_SELECT, mapDbProductToProduct, type DbProductRow } from '@/lib/supabase/mappers';
import ProductClient from './ProductClient';

export const revalidate = 60;

export async function generateStaticParams() {
  const { data } = await anonClient().from('products').select('slug');
  return (data ?? []).flatMap((p) => ['en', 'ar'].map((locale) => ({ locale, slug: p.slug })));
}

async function getProduct(slug: string) {
  const { data, error } = await anonClient()
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw new Error(`product/${slug}: ${error.message}`);
  return data ? mapDbProductToProduct(data as unknown as DbProductRow) : null;
}

export async function generateMetadata({
  params,
}: {
  params: { locale: string; slug: string };
}): Promise<Metadata> {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  const p = await getProduct(params.slug);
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

export default async function ProductPage({
  params,
}: {
  params: { locale: string; slug: string };
}) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  const product = await getProduct(params.slug);
  if (!product) notFound();

  // Related rail: same category, a handful of others. One extra query, only on this
  // page — the shop grid already loads the full catalogue itself.
  const { data: relatedRows, error } = await anonClient()
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('category_slug', product.category)
    .neq('slug', product.slug)
    .limit(4);
  if (error) throw new Error(`product/${params.slug}: related — ${error.message}`);

  const related = ((relatedRows ?? []) as unknown as DbProductRow[]).map(mapDbProductToProduct);

  return <ProductClient locale={locale} product={product} related={related} />;
}
