import { getDict, isLocale, type Locale } from '@/lib/i18n';
import { anonClient } from '@/lib/supabase/server';
import { PRODUCT_SELECT, mapDbProductToProduct, type DbProductRow } from '@/lib/supabase/mappers';
import CartClient from './CartClient';

export const revalidate = 60;

export function generateMetadata({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return { title: getDict(locale).cart.title };
}

export default async function CartPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;

  const { data, error } = await anonClient().from('products').select(PRODUCT_SELECT);
  if (error) throw new Error(`cart: failed to load products — ${error.message}`);

  const products = ((data ?? []) as unknown as DbProductRow[]).map(mapDbProductToProduct);

  return <CartClient locale={locale} products={products} />;
}
