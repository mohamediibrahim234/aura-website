import { redirect } from 'next/navigation';
import { getDict, isLocale, type Locale } from '@/lib/i18n';
import { currentAdmin } from '@/lib/server/auth';
import AdminClient from './AdminClient';

// The session is read per request, so this page can never be statically cached.
export const dynamic = 'force-dynamic';

export function generateMetadata({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return { title: getDict(locale).admin.title, robots: { index: false, follow: false } };
}

export default async function AdminPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;

  // The real gate. Nothing about the admin UI is sent to the browser without a valid
  // server-side session — this is not a hidden route, it is an unrendered one.
  const admin = await currentAdmin();
  if (!admin) redirect(`/${locale}/admin/login`);

  return <AdminClient locale={locale} adminEmail={admin.email} />;
}
