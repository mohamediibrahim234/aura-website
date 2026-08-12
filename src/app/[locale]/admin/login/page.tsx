import { redirect } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n';
import { currentAdmin } from '@/lib/server/auth';
import LoginClient from './LoginClient';

export const dynamic = 'force-dynamic';

export function generateMetadata() {
  return { title: 'Admin sign in — AURA', robots: { index: false, follow: false } };
}

export default async function AdminLoginPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;

  // Already signed in — no reason to show the form again.
  if (await currentAdmin()) redirect(`/${locale}/admin`);

  return <LoginClient locale={locale} />;
}
