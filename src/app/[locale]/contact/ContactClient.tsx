'use client';

import { useState } from 'react';
import { getDict, type Locale } from '@/lib/i18n';
import { useShop } from '@/store/useShop';
import type { SocialLink } from '@/lib/types';
import { WHATSAPP_NUMBER } from '@/lib/seed';
import { SocialIcon } from '@/components/Icons';
import PageHeading from '@/components/PageHeading';
import Reveal from '@/components/Reveal';

export default function ContactClient({ locale, socials }: { locale: Locale; socials: SocialLink[] }) {
  const t = getDict(locale);
  const addNotify = useShop((s) => s.addNotify);
  const [val, setVal] = useState('');
  const [done, setDone] = useState(false);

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
    <div className="container-aura pb-32">
      <PageHeading eyebrow={t.contact.eyebrow} title={t.contact.title} sub={t.contact.lead} />

      <div className="mt-12 grid gap-14 md:grid-cols-12 md:gap-10">
        <Reveal className="md:col-span-5">
          <h2 className="eyebrow mb-6">{t.contact.supportTitle}</h2>
          <p className="max-w-sm text-[14px] leading-[1.9] text-bone-dim">{t.contact.supportBody}</p>
          <p className="mt-5 text-[12px] text-bone-faint">{t.contact.hours}</p>

          <a
            href={`https://wa.me/${WHATSAPP_NUMBER}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-brass mt-9"
          >
            {t.common.whatsapp}
          </a>
        </Reveal>

        <div className="md:col-span-6 md:col-start-7">
          <Reveal>
            <h2 className="eyebrow mb-6">{t.contact.followTitle}</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {socials.map((s) => (
                <li key={s.id}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between border border-bone/[0.12] px-5 py-4 transition-colors duration-300 hover:border-brass/50"
                  >
                    <span className="flex items-center gap-3 text-[14px] text-bone transition-colors group-hover:text-brass">
                      <SocialIcon name={s.icon} className="h-[18px] w-[18px]" />
                      {s.label}
                    </span>
                    <span className="text-brass opacity-0 transition-opacity group-hover:opacity-100">
                      →
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={0.08} className="mt-12 border border-brass/20 p-7 md:p-9">
            <h2 className="display mb-3 text-[6vw] text-bone sm:text-[3vw] md:text-[1.7rem]">
              {t.contact.newsletterTitle}
            </h2>
            <p className="text-[13px] leading-relaxed text-bone-dim">{t.contact.newsletterBody}</p>

            {done ? (
              <p className="mt-6 text-[14px] text-brass">{t.contact.newsletterDone}</p>
            ) : (
              <form onSubmit={submit} className="mt-6 flex items-end gap-3">
                <input
                  value={val}
                  onChange={(e) => setVal(e.target.value)}
                  placeholder={t.contact.newsletterPlaceholder}
                  aria-label={t.contact.newsletterPlaceholder}
                  className="field flex-1"
                />
                <button type="submit" className="btn-ghost !px-6 !py-3">
                  {t.contact.newsletterCta}
                </button>
              </form>
            )}
          </Reveal>
        </div>
      </div>
    </div>
  );
}
