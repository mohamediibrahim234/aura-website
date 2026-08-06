import { getDict, isLocale, type Locale } from '@/lib/i18n';
import AuthClient from '@/components/AuthClient';

export function generateMetadata({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return { title: getDict(locale).auth.signup };
}

export default function SignupPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return <AuthClient locale={locale} mode="signup" />;
}
