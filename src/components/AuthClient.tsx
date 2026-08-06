'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getDict, type Locale } from '@/lib/i18n';
import { useShop } from '@/store/useShop';
import { isValidEmail } from '@/lib/shop';

type Mode = 'login' | 'signup' | 'reset';

export default function AuthClient({ locale, mode }: { locale: Locale; mode: Mode }) {
  const t = getDict(locale);
  const router = useRouter();
  const login = useShop((s) => s.login);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (mode === 'signup' && !name.trim()) err.name = t.checkout.required;
    if (!email.trim()) err.email = t.checkout.required;
    else if (!isValidEmail(email)) err.email = t.checkout.invalidEmail;
    if (mode !== 'reset' && password.length < 6) err.password = t.checkout.required;
    setErrors(err);
    if (Object.keys(err).length) return;

    if (mode === 'reset') {
      setSent(true);
      return;
    }

    login({ email: email.trim(), name: name.trim() || email.split('@')[0] });
    router.push(`/${locale}/account`);
  }

  const title = mode === 'login' ? t.auth.login : mode === 'signup' ? t.auth.signup : t.auth.reset;

  return (
    <div className="container-aura pb-32 pt-36 md:pt-44">
      <div className="mx-auto max-w-md">
        <h1 className="display text-[12vw] text-bone sm:text-[8vw] md:text-[3.4rem]">{title}</h1>

        {mode === 'reset' && (
          <p className="mt-5 text-[14px] leading-relaxed text-bone-dim">{t.auth.resetBody}</p>
        )}

        {sent ? (
          <div className="mt-10 border border-brass/25 p-7">
            <p className="text-[14px] text-brass">{t.auth.resetSent}</p>
            <Link
              href={`/${locale}/login`}
              className="link-underline mt-5 inline-block text-[11px] uppercase tracking-wide2 text-bone-dim"
            >
              {t.auth.backToLogin}
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-10 space-y-7">
            {mode === 'signup' && (
              <div>
                <label htmlFor="name" className="eyebrow !text-bone-faint">
                  {t.auth.name}
                </label>
                <input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`field mt-2 ${errors.name ? '!border-brass' : ''}`}
                />
                {errors.name && <p className="mt-2 text-[12px] text-brass">{errors.name}</p>}
              </div>
            )}

            <div>
              <label htmlFor="email" className="eyebrow !text-bone-faint">
                {t.auth.email}
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`field mt-2 ${errors.email ? '!border-brass' : ''}`}
              />
              {errors.email && <p className="mt-2 text-[12px] text-brass">{errors.email}</p>}
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-baseline justify-between">
                  <label htmlFor="password" className="eyebrow !text-bone-faint">
                    {t.auth.password}
                  </label>
                  {mode === 'login' && (
                    <Link href={`/${locale}/reset`} className="text-[11px] text-bone-faint hover:text-brass">
                      {t.auth.forgot}
                    </Link>
                  )}
                </div>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`field mt-2 ${errors.password ? '!border-brass' : ''}`}
                />
                {errors.password && <p className="mt-2 text-[12px] text-brass">{errors.password}</p>}
              </div>
            )}

            <button type="submit" className="btn-brass w-full">
              {mode === 'reset' ? t.auth.sendReset : title}
            </button>
          </form>
        )}

        {mode !== 'reset' && !sent && (
          <p className="mt-8 text-[13px] text-bone-faint">
            {mode === 'login' ? t.auth.noAccount : t.auth.haveAccount}{' '}
            <Link
              href={`/${locale}/${mode === 'login' ? 'signup' : 'login'}`}
              className="text-brass underline underline-offset-4"
            >
              {mode === 'login' ? t.auth.signup : t.auth.login}
            </Link>
          </p>
        )}

        <p className="mt-3 text-[13px] text-bone-faint">
          <Link href={`/${locale}/checkout`} className="link-underline">
            {t.auth.orGuest}
          </Link>
        </p>
      </div>
    </div>
  );
}
