import { getDict, isLocale, type Locale } from '@/lib/i18n';
import CartClient from './CartClient';

export function generateMetadata({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return { title: getDict(locale).cart.title };
}

export default function CartPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return <CartClient locale={locale} />;
}
