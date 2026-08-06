import { getDict, isLocale, type Locale } from '@/lib/i18n';
import OrderClient from './OrderClient';

export function generateMetadata({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return { title: getDict(locale).confirm.title, robots: { index: false } };
}

export default function OrderPage({ params }: { params: { locale: string; id: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return <OrderClient locale={locale} id={params.id} />;
}
