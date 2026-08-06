import { getDict, isLocale, type Locale } from '@/lib/i18n';
import CheckoutClient from './CheckoutClient';

export function generateMetadata({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return { title: getDict(locale).checkout.title, robots: { index: false } };
}

export default function CheckoutPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return <CheckoutClient locale={locale} />;
}
