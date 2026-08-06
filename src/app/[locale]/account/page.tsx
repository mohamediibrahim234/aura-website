import { getDict, isLocale, type Locale } from '@/lib/i18n';
import AccountClient from './AccountClient';

export function generateMetadata({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return { title: getDict(locale).account.title, robots: { index: false } };
}

export default function AccountPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return <AccountClient locale={locale} />;
}
