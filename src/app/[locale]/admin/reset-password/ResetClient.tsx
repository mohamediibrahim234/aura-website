'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Locale } from '@/lib/i18n';

export default function ResetClient({
  locale,
  token,
  initialError,
}: {
  locale: Locale;
  token: string;
  /** Set when the token was already invalid on arrival, so no form is shown at all. */
  initialError: string | null;
}) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [dead, setDead] = useState(Boolean(initialError));
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/admin/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not reset the password.');
        // A dead token cannot be retried, so hide the form rather than invite a retry.
        if (/link/i.test(data.error || '')) setDead(true);
      } else {
        setDone(true);
      }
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
        <h1 className="display mb-3 text-[2.4rem] leading-[0.95] text-bone">
          {done ? 'Password set' : 'Choose a new password'}
        </h1>

        {done ? (
          <>
            <p className="mb-10 text-[13px] leading-relaxed text-bone-dim">
              Your password has been changed and every signed-in session was ended. Sign in
              with your new password.
            </p>
            <Link href={`/${locale}/admin/login`} className="btn-brass w-full justify-center">
              Go to sign in
            </Link>
          </>
        ) : dead ? (
          <>
            <p role="alert" className="mb-10 text-[13px] leading-relaxed text-brass">
              {error}
            </p>
            <Link href={`/${locale}/admin/forgot`} className="btn-brass w-full justify-center">
              Request a new link
            </Link>
          </>
        ) : (
          <>
            <p className="mb-10 text-[13px] leading-relaxed text-bone-dim">
              This link works once. Choose a password you have not used here before.
            </p>

            <form onSubmit={submit} noValidate>
              <label htmlFor="password" className="eyebrow !text-bone-faint">
                New password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-line mt-3 w-full"
                dir="ltr"
              />
              <p className="mt-2 text-[11px] leading-relaxed text-bone-faint">
                At least 12 characters, with upper and lower case letters and a number.
              </p>

              <label htmlFor="confirm" className="eyebrow mt-8 block !text-bone-faint">
                Confirm new password
              </label>
              <input
                id="confirm"
                type="password"
                autoComplete="new-password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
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
                {busy ? 'Saving…' : 'Set new password'}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
