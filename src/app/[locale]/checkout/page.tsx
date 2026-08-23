import { getDict, isLocale, type Locale } from '@/lib/i18n';
import { anonClient } from '@/lib/supabase/server';
import { PRODUCT_SELECT, mapDbProductToProduct, type DbProductRow } from '@/lib/supabase/mappers';
import CheckoutClient from './CheckoutClient';

export const revalidate = 60;

export function generateMetadata({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return { title: getDict(locale).checkout.title, robots: { index: false } };
}

export default async function CheckoutPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;

  const { data, error } = await anonClient().from('products').select(PRODUCT_SELECT);
  if (error) throw new Error(`checkout: failed to load products — ${error.message}`);

  const products = ((data ?? []) as unknown as DbProductRow[]).map(mapDbProductToProduct);

  return <CheckoutClient locale={locale} products={products} />;
}
