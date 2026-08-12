import { isLocale, type Locale } from '@/lib/i18n';
import ForgotClient from './ForgotClient';

export const dynamic = 'force-dynamic';

export function generateMetadata() {
  return { title: 'Reset password — AURA', robots: { index: false, follow: false } };
}

export default function ForgotPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return <ForgotClient locale={locale} />;
}
