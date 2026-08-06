import { getDict, isLocale, type Locale } from '@/lib/i18n';
import AdminClient from './AdminClient';

export function generateMetadata({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return { title: getDict(locale).admin.title, robots: { index: false, follow: false } };
}

export default function AdminPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return <AdminClient locale={locale} />;
}
