'use client';

import { useCallback, useEffect, useState } from 'react';
import { getDict, type Locale } from '@/lib/i18n';

type AdminSummary = { id: string; email: string; createdAt: string };

export default function AdminAccounts({
  locale,
  currentEmail,
}: {
  locale: Locale;
  /** Used to label the caller's own row; the server decides who that is. */
  currentEmail: string;
}) {
  const t = getDict(locale);
  const [admins, setAdmins] = useState<AdminSummary[] | null>(null);
  const [open, setOpen] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  // Removal is a two-step: clicking Remove arms the row, and only the armed row shows a
  // password field and a confirm button. An inline step rather than window.confirm, so the
  // account being removed stays visible while you decide.
  const [armed, setArmed] = useState<string | null>(null);
  const [delPassword, setDelPassword] = useState('');
  const [delBusy, setDelBusy] = useState(false);
  const [delError, setDelError] = useState<string | null>(null);

  function disarm() {
    setArmed(null);
    setDelPassword('');
    setDelError(null);
  }

  async function remove(id: string) {
    setDelBusy(true);
    setDelError(null);
    try {
      const res = await fetch('/api/admin/admins', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, currentPassword: delPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDelError(data.error || t.admin.acc.removeFailed);
      } else {
        setDone(t.admin.acc.removed.replace('{email}', data.email));
        disarm();
        load();
      }
    } catch {
      setDelError(t.admin.acc.removeFailed);
    } finally {
      setDelBusy(false);
    }
  }

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/admins');
      if (!res.ok) return;
      const data = await res.json();
      setAdmins(data.admins);
    } catch {
      /* the list is informational; a failure here should not block the form */
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function suggest() {
    // Same alphabet as the server-side generator: no ambiguous glyphs, so it survives
    // being read aloud or retyped.
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_=+';
    const bytes = new Uint8Array(20);
    crypto.getRandomValues(bytes);
    const pw = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
    setPassword(pw);
    setConfirm(pw);
    setDone(null);
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDone(null);

    if (password !== confirm) {
      setError(t.admin.acc.mismatch);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/admin/admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, currentPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t.admin.acc.addFailed);
      } else {
        setDone(t.admin.acc.added.replace('{email}', data.admin.email));
        setEmail('');
        setPassword('');
        setConfirm('');
        setCurrentPassword('');
        setOpen(false);
        load();
      }
    } catch {
      setError(t.admin.acc.addFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-16 max-w-lg border-t border-bone/[0.08] pt-12">
      <h2 className="mb-2 text-[13px] uppercase tracking-wide2 text-brass">
        {t.admin.acc.teamHeading}
      </h2>
      <p className="mb-8 text-[13px] leading-relaxed text-bone-dim">{t.admin.acc.teamIntro}</p>

      <ul className="mb-8">
        {admins === null ? (
          <li className="py-3 text-[12px] text-bone-faint">{t.admin.acc.loading}</li>
        ) : (
          admins.map((a) => {
            const isSelf = a.email === currentEmail;
            const isLast = admins.length <= 1;
            return (
              <li key={a.id} className="border-b border-bone/[0.06] py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <span className="text-[13px] text-bone" dir="ltr">
                    {a.email}
                    {isSelf && (
                      <span className="ms-3 text-[10px] uppercase tracking-wide2 text-brass">
                        {t.admin.acc.you}
                      </span>
                    )}
                  </span>
                  <span className="flex items-baseline gap-4">
                    <span className="text-[11px] text-bone-faint">
                      {new Date(a.createdAt).toLocaleDateString(
                        locale === 'ar' ? 'ar-EG' : 'en-GB'
                      )}
                    </span>
                    {/* Not offered for your own account or the only account. The server
                        enforces both regardless — this just keeps the dead end out of reach. */}
                    {!isSelf && !isLast && armed !== a.id && (
                      <button
                        type="button"
                        onClick={() => {
                          setArmed(a.id);
                          setDelPassword('');
                          setDelError(null);
                          setDone(null);
                        }}
                        className="text-[10px] uppercase tracking-wide2 text-bone-faint
                                   transition-colors hover:text-brass"
                      >
                        {t.admin.acc.remove}
                      </button>
                    )}
                  </span>
                </div>

                {armed === a.id && (
                  <div className="mt-4 border-s-2 border-brass/40 ps-4">
                    <p className="text-[12px] leading-relaxed text-bone-dim">
                      {t.admin.acc.removeConfirm.replace('{email}', a.email)}
                    </p>
                    <label
                      htmlFor={`del-pw-${a.id}`}
                      className="eyebrow mt-4 block !text-bone-faint"
                    >
                      {t.admin.acc.current}
                    </label>
                    <input
                      id={`del-pw-${a.id}`}
                      type="password"
                      autoComplete="current-password"
                      value={delPassword}
                      onChange={(e) => setDelPassword(e.target.value)}
                      className="field mt-2"
                      dir="ltr"
                    />
                    {delError && (
                      <p role="alert" className="mt-3 text-[12px] leading-relaxed text-brass">
                        {delError}
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        disabled={delBusy}
                        onClick={() => remove(a.id)}
                        className="border border-brass px-4 py-2 text-[11px] uppercase
                                   tracking-wide2 text-brass transition-colors
                                   hover:bg-brass hover:text-ink disabled:opacity-40"
                      >
                        {delBusy ? t.admin.acc.removing : t.admin.acc.confirmRemove}
                      </button>
                      <button
                        type="button"
                        onClick={disarm}
                        className="text-[11px] uppercase tracking-wide2 text-bone-faint hover:text-brass"
                      >
                        {t.admin.acc.cancel}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })
        )}
      </ul>

      {done && <p className="mb-6 text-[13px] leading-relaxed text-brass">{done}</p>}

      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="btn-ghost">
          {t.admin.acc.addAdmin}
        </button>
      ) : (
        <form onSubmit={submit} noValidate>
          <label htmlFor="new-admin-email" className="eyebrow !text-bone-faint">
            {t.admin.acc.newEmail}
          </label>
          <input
            id="new-admin-email"
            type="email"
            autoComplete="off"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field mt-2"
            dir="ltr"
          />

          <div className="mt-7 flex items-baseline justify-between gap-4">
            <label htmlFor="new-admin-pw" className="eyebrow !text-bone-faint">
              {t.admin.acc.initialPassword}
            </label>
            <button
              type="button"
              onClick={suggest}
              className="text-[10px] uppercase tracking-wide2 text-brass hover:underline"
            >
              {t.admin.acc.generate}
            </button>
          </div>
          <input
            id="new-admin-pw"
            /* Shown, not masked: whoever creates the account has to pass it on, and it is
               replaceable by the new admin at any time from Account settings. */
            type="text"
            autoComplete="off"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field mt-2 font-mono text-[13px]"
            dir="ltr"
          />
          <p className="mt-2 text-[11px] leading-relaxed text-bone-faint">
            {t.admin.acc.addRule}
          </p>

          <label htmlFor="new-admin-confirm" className="eyebrow mt-7 block !text-bone-faint">
            {t.admin.acc.confirm}
          </label>
          <input
            id="new-admin-confirm"
            type="text"
            autoComplete="off"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="field mt-2 font-mono text-[13px]"
            dir="ltr"
          />

          <div className="my-8 h-px bg-bone/[0.08]" />

          <label htmlFor="new-admin-current" className="eyebrow !text-bone-faint">
            {t.admin.acc.current}
          </label>
          <input
            id="new-admin-current"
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

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button type="submit" disabled={busy} className="btn-brass">
              {busy ? t.admin.acc.creating : t.admin.acc.createAdmin}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
              className="text-[11px] uppercase tracking-wide2 text-bone-faint hover:text-brass"
            >
              {t.admin.acc.cancel}
            </button>
          </div>
        </form>
      )}

      <p className="mt-8 text-[11px] leading-relaxed text-bone-faint">{t.admin.acc.teamNote}</p>
    </div>
  );
}
