import { getDict, isLocale, type Locale } from '@/lib/i18n';
import AboutClient from './AboutClient';

export function generateMetadata({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  const t = getDict(locale);
  return { title: t.about.eyebrow, description: t.about.lead };
}

export default function AboutPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return <AboutClient locale={locale} />;
}
