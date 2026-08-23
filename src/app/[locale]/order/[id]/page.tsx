import { notFound } from 'next/navigation';
import { getDict, isLocale, type Locale } from '@/lib/i18n';
import { adminClient } from '@/lib/supabase/server';
import { mapDbOrderToOrder } from '@/lib/supabase/mappers';
import OrderClient from './OrderClient';

export const dynamic = 'force-dynamic';

export function generateMetadata({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return { title: getDict(locale).confirm.title, robots: { index: false } };
}

/**
 * Reads with the SERVICE ROLE client, not the anon one. `orders` has no anon SELECT
 * policy — guest orders (user_id null) never match `auth.uid() = user_id` — so an
 * anon-key read here would 403 for every order placed today. The order number in the
 * URL is the access control for a guest order (same as the pre-migration design, where
 * it was the localStorage lookup key with no stronger protection either); this is not
 * currently strengthened with a real per-customer session, which is out of scope for
 * this migration — see README.
 */
export default async function OrderPage({
  params,
}: {
  params: { locale: string; id: string };
}) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;

  const db = adminClient();
  const { data: orderRow, error } = await db
    .from('orders')
    .select('*')
    .eq('order_number', params.id)
    .maybeSingle();
  if (error) throw new Error(`order/${params.id}: ${error.message}`);
  if (!orderRow) notFound();

  const { data: items, error: itemsError } = await db
    .from('order_items')
    .select('*')
    .eq('order_id', orderRow.id);
  if (itemsError) throw new Error(`order/${params.id}: ${itemsError.message}`);

  const order = mapDbOrderToOrder(orderRow, items ?? []);

  return <OrderClient locale={locale} order={order} />;
}
