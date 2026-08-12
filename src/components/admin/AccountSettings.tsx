'use client';

import { useState } from 'react';
import { getDict, type Locale } from '@/lib/i18n';

export default function AccountSettings({
  locale,
  email,
  onEmailChange,
}: {
  locale: Locale;
  email: string;
  onEmailChange: (email: string) => void;
}) {
  const t = getDict(locale);
  const [nextEmail, setNextEmail] = useState(email);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDone(null);

    if (newPassword && newPassword !== confirmPassword) {
      setError(t.admin.acc.mismatch);
      return;
    }
    if (nextEmail.trim().toLowerCase() === email && !newPassword) {
      setError(t.admin.acc.nothing);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/admin/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          email: nextEmail,
          newPassword: newPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t.admin.acc.failed);
      } else {
        onEmailChange(data.email);
        setNextEmail(data.email);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setDone(t.admin.acc.saved);
      }
    } catch {
      setError(t.admin.acc.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-lg">
      <h2 className="mb-2 text-[13px] uppercase tracking-wide2 text-brass">
        {t.admin.acc.heading}
      </h2>
      <p className="mb-9 text-[13px] leading-relaxed text-bone-dim">{t.admin.acc.intro}</p>

      <form onSubmit={submit} noValidate>
        <label htmlFor="acc-email" className="eyebrow !text-bone-faint">
          {t.admin.acc.email}
        </label>
        <input
          id="acc-email"
          type="email"
          autoComplete="username"
          value={nextEmail}
          onChange={(e) => setNextEmail(e.target.value)}
          className="field mt-2"
          dir="ltr"
        />

        <div className="my-9 h-px bg-bone/[0.08]" />

        <label htmlFor="acc-new" className="eyebrow !text-bone-faint">
          {t.admin.acc.newPassword}
        </label>
        <input
          id="acc-new"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="field mt-2"
          dir="ltr"
        />
        <p className="mt-2 text-[11px] text-bone-faint">{t.admin.acc.rule}</p>

        <label htmlFor="acc-confirm" className="eyebrow mt-7 block !text-bone-faint">
          {t.admin.acc.confirm}
        </label>
        <input
          id="acc-confirm"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="field mt-2"
          dir="ltr"
        />

        <div className="my-9 h-px bg-bone/[0.08]" />

        {/* Required for any change: proves it is the account holder at the keyboard and
            not someone who walked up to an unlocked laptop. */}
        <label htmlFor="acc-current" className="eyebrow !text-bone-faint">
          {t.admin.acc.current}
        </label>
        <input
          id="acc-current"
          type="password"
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="field mt-2"
          dir="ltr"
        />

        {error && (
          <p role="alert" className="mt-6 text-[13px] leading-relaxed text-brass">
            {error}
          </p>
        )}
        {done && <p className="mt-6 text-[13px] text-brass">{done}</p>}

        <button type="submit" disabled={busy} className="btn-brass mt-8">
          {busy ? t.admin.acc.saving : t.admin.acc.save}
        </button>
      </form>

      <p className="mt-10 text-[11px] leading-relaxed text-bone-faint">{t.admin.acc.note}</p>
    </div>
  );
}
