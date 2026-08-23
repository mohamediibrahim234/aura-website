import type { Metadata } from 'next';
import { getDict, isLocale, type Locale } from '@/lib/i18n';
import { anonClient } from '@/lib/supabase/server';
import { PRODUCT_SELECT, mapDbProductToProduct, type DbProductRow } from '@/lib/supabase/mappers';
import ShopClient from './ShopClient';

// Revalidated on a timer rather than on every request — the catalogue changes when an
// admin saves a product, not on every storefront visit.
export const revalidate = 60;

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  const t = getDict(locale);
  return {
    title: t.shop.title,
    description:
      locale === 'ar'
        ? 'تصفّح مجموعة AURA من الهوديز والتي شيرت الثقيلة. كميات محدودة، شحن لكل محافظات مصر.'
        : 'Browse the AURA collection of heavyweight hoodies and t-shirts. Limited runs, shipped across Egypt.',
  };
}

export default async function ShopPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;

  const { data, error } = await anonClient()
    .from('products')
    .select(PRODUCT_SELECT)
    .order('created_at', { ascending: true });

  if (error) throw new Error(`shop: failed to load products — ${error.message}`);

  const products = ((data ?? []) as unknown as DbProductRow[]).map(mapDbProductToProduct);

  return <ShopClient locale={locale} products={products} />;
}
