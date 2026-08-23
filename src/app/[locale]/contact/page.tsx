import { getDict, isLocale, type Locale } from '@/lib/i18n';
import { anonClient } from '@/lib/supabase/server';
import ContactClient from './ContactClient';

export const revalidate = 60;

export function generateMetadata({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  const t = getDict(locale);
  return { title: t.contact.title, description: t.contact.lead };
}

export default async function ContactPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;

  const { data, error } = await anonClient().from('social_links').select('*').order('sort_order');
  if (error) throw new Error(`contact: failed to load social links — ${error.message}`);

  return <ContactClient locale={locale} socials={data ?? []} />;
}
