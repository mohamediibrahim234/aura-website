'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Locale } from '@/lib/i18n';

export default function ForgotClient({ locale }: { locale: Locale }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, locale }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || 'Could not send the reset link.');
      else setSent(data.message);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative z-10 flex min-h-[100svh] items-center justify-center px-6 py-24">
      <div className="w-full max-w-[26rem]">
        <p className="eyebrow mb-5">AURA</p>
        <h1 className="display mb-3 text-[2.4rem] leading-[0.95] text-bone">Reset password</h1>

        {sent ? (
          <>
            {/* Deliberately the same message whether or not the address is on file. */}
            <p className="mb-10 text-[13px] leading-relaxed text-bone-dim">{sent}</p>
            <p className="text-[12px] leading-relaxed text-bone-faint">
              The link works once and expires in 30 minutes. Check your spam folder if it
              does not arrive.
            </p>
            <Link
              href={`/${locale}/admin/login`}
              className="mt-10 inline-block text-[11px] uppercase tracking-wide2 text-brass hover:underline"
            >
              Back to sign in
            </Link>
          </>
        ) : (
          <>
            <p className="mb-10 text-[13px] leading-relaxed text-bone-dim">
              Enter the email you sign in with and we will send a link to choose a new
              password.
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

              {error && (
                <p role="alert" className="mt-6 text-[13px] leading-relaxed text-brass">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn-brass mt-10 w-full justify-center"
              >
                {busy ? 'Sending…' : 'Send reset link'}
              </button>
            </form>

            <Link
              href={`/${locale}/admin/login`}
              className="mt-8 inline-block text-[11px] uppercase tracking-wide2 text-bone-faint hover:text-brass"
            >
              Back to sign in
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
