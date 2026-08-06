'use client';

import { getDict, type Locale } from '@/lib/i18n';
import { WHATSAPP_NUMBER } from '@/lib/seed';
import { SocialIcon } from './Icons';

export default function WhatsAppButton({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  return (
    <a
      href={`https://wa.me/${WHATSAPP_NUMBER}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t.common.whatsapp}
      className="group fixed bottom-6 start-6 z-[110] flex h-12 w-12 items-center justify-center
                 border border-brass/30 bg-ink-800/90 text-brass backdrop-blur-sm
                 transition-[transform,background-color,border-color] duration-500 ease-expo
                 hover:-translate-y-0.5 hover:border-brass hover:bg-brass hover:text-ink"
    >
      <SocialIcon name="whatsapp" className="h-5 w-5" />
      <span className="pointer-events-none absolute start-full ms-3 whitespace-nowrap border border-bone/10 bg-ink-800/95 px-3 py-1.5 text-[11px] uppercase tracking-wide2 text-bone opacity-0 transition-opacity duration-300 group-hover:opacity-100">
        {t.common.whatsapp}
      </span>
    </a>
  );
}
