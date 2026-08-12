import { isLocale, type Locale } from '@/lib/i18n';
import { inspectResetToken } from '@/lib/server/auth';
import ResetClient from './ResetClient';

export const dynamic = 'force-dynamic';

export function generateMetadata() {
  return { title: 'Choose a new password — AURA', robots: { index: false, follow: false } };
}

const MESSAGE = {
  invalid: 'This reset link is not valid. Request a new one.',
  expired: 'This reset link has expired. Request a new one.',
  used: 'This reset link has already been used. Request a new one.',
};

export default async function ResetPasswordPage({
  params,
  searchParams,
}: {
  params: { locale: string };
  searchParams: { token?: string };
}) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  const token = searchParams.token ?? '';

  // Checked server-side before rendering, so a dead link shows the reason immediately
  // rather than only after the visitor types a password. This does not consume the token.
  const check = await inspectResetToken(token);

  return (
    <ResetClient
      locale={locale}
      token={token}
      initialError={check.ok ? null : MESSAGE[check.reason]}
    />
  );
}
