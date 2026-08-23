'use client';

import { useState } from 'react';
import Link from 'next/link';
import { getDict, type Locale } from '@/lib/i18n';
import { useShop } from '@/store/useShop';
import type { SocialLink } from '@/lib/types';
import { SocialIcon } from './Icons';

/** `socials` comes from the layout (server component, Supabase, ISR) — see layout.tsx. */
export default function Footer({ locale, socials }: { locale: Locale; socials: SocialLink[] }) {
  const t = getDict(locale);
  const addNotify = useShop((s) => s.addNotify);
  const [val, setVal] = useState('');
  const [done, setDone] = useState(false);

  const year = new Date().getFullYear();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!val.trim()) return;
    addNotify({
      id: `${Date.now()}`,
      contact: val.trim(),
      createdAt: new Date().toISOString(),
      source: 'newsletter',
    });
    setDone(true);
    setVal('');
  }

  return (
    <footer className="relative z-10 mt-32 border-t border-bone/[0.08] bg-ink/60 pb-10 pt-20 backdrop-blur-[2px]">
      <div className="container-aura">
        <div className="grid gap-14 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="wordmark font-display text-[26px] font-semibold tracking-[0.3em] text-bone">
              AURA
            </p>
            <p className="mt-3 font-display text-[15px] tracking-tighter text-brass">
              {t.footer.tagline}
            </p>

            <form onSubmit={submit} className="mt-10 max-w-sm">
              <label htmlFor="nl" className="eyebrow !text-bone-faint">
                {t.footer.newsletter}
              </label>
              <div className="mt-3 flex items-center gap-3">
                <input
                  id="nl"
                  value={val}
                  onChange={(e) => {
                    setVal(e.target.value);
                    setDone(false);
                  }}
                  placeholder={t.contact.newsletterPlaceholder}
                  className="field flex-1"
                />
                <button type="submit" className="whitespace-nowrap text-[11px] uppercase tracking-wide2 text-brass transition-opacity hover:opacity-70">
                  {t.footer.subscribe}
                </button>
              </div>
              {done && <p className="mt-3 text-[12px] text-brass">{t.contact.newsletterDone}</p>}
            </form>
          </div>

          <div className="md:col-span-3">
            <p className="eyebrow mb-6">{t.footer.nav}</p>
            <ul className="space-y-3">
              {/* No admin link: /admin is reachable only by typing the URL directly. */}
              {[
                { href: `/${locale}/shop`, label: t.nav.shop },
                { href: `/${locale}/about`, label: t.nav.about },
                { href: `/${locale}/contact`, label: t.nav.contact },
                { href: `/${locale}/account`, label: t.nav.account },
              ].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="link-underline text-[14px] text-bone-dim hover:text-bone">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="eyebrow mb-6">{t.footer.follow}</p>
            <ul className="flex flex-wrap gap-3">
              {socials.map((s) => (
                <li key={s.id}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center gap-2 border border-bone/12 px-4 py-2.5 text-[12px] text-bone-dim transition-colors hover:border-brass/50 hover:text-brass"
                  >
                    <SocialIcon name={s.icon} />
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>

            <p className="mt-8 max-w-xs text-[13px] leading-relaxed text-bone-faint">
              {t.contact.supportBody}
            </p>
          </div>
        </div>

        <div className="rule mt-16" />

        <div className="mt-6 flex flex-col gap-3 text-[11px] uppercase tracking-wide2 text-bone-faint sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} AURA. {t.footer.rights}
          </p>
          <p>{t.footer.madeIn}</p>
        </div>
      </div>
    </footer>
  );
}
