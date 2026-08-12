'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Locale } from '@/lib/i18n';

export default function LoginClient({ locale }: { locale: Locale }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not sign in.');
        setBusy(false);
        return;
      }
      // Full navigation, not router.push: the session gate runs on the server, so the
      // admin page has to be fetched fresh with the new cookie attached.
      window.location.assign(`/${locale}/admin`);
    } catch {
      setError('Network error. Please try again.');
      setBusy(false);
    }
  }

  return (
    <main className="relative z-10 flex min-h-[100svh] items-center justify-center px-6 py-24">
      <div className="w-full max-w-[26rem]">
        <p className="eyebrow mb-5">AURA</p>
        <h1 className="display mb-3 text-[2.6rem] leading-[0.95] text-bone">Admin</h1>
        <p className="mb-10 text-[13px] leading-relaxed text-bone-dim">
          Sign in to manage products, orders and site copy.
        </p>

        <form onSubmit={submit} noValidate>
          <label htmlFor="email" className="eyebrow !text-bone-faint">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-line mt-3 w-full"
            dir="ltr"
          />

          <label htmlFor="password" className="eyebrow mt-8 block !text-bone-faint">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input-line mt-3 w-full"
            dir="ltr"
          />

          <Link
            href={`/${locale}/admin/forgot`}
            className="mt-4 inline-block text-[11px] uppercase tracking-wide2 text-bone-faint
                       transition-colors hover:text-brass"
          >
            Forgot password?
          </Link>

          {error && (
            <p role="alert" className="mt-6 text-[13px] leading-relaxed text-brass">
              {error}
            </p>
          )}

          <button type="submit" disabled={busy} className="btn-brass mt-10 w-full justify-center">
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-10 text-[11px] leading-relaxed text-bone-faint">
          Five failed attempts locks this account for 15 minutes.
        </p>
      </div>
    </main>
  );
}
