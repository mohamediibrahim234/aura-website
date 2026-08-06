import { getDict, isLocale, type Locale } from '@/lib/i18n';
import ContactClient from './ContactClient';

export function generateMetadata({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  const t = getDict(locale);
  return { title: t.contact.title, description: t.contact.lead };
}

export default function ContactPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return <ContactClient locale={locale} />;
}
