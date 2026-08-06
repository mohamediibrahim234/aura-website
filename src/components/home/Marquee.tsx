'use client';

import type { Locale } from '@/lib/i18n';

const WORDS_EN = ['Feel the Aura', 'Drop 001', 'Made in Egypt', 'Never Restocked'];
const WORDS_AR = ['اشعر بالهالة', 'الإصدار ٠٠١', 'صُنع في مصر', 'لا يُعاد أبدًا'];

export default function Marquee({ locale }: { locale: Locale }) {
  const words = locale === 'ar' ? WORDS_AR : WORDS_EN;
  const row = [...words, ...words, ...words];

  return (
    <div
      aria-hidden
      className="relative overflow-hidden border-y border-bone/[0.07] py-6 md:py-8"
    >
      <div className="marquee flex w-max items-center gap-10 whitespace-nowrap md:gap-16">
        {row.map((w, i) => (
          <span key={i} className="flex items-center gap-10 md:gap-16">
            <span className="font-display text-[13px] uppercase tracking-wide3 text-bone-faint md:text-[15px]">
              {w}
            </span>
            <span className="h-1 w-1 rotate-45 bg-brass" />
          </span>
        ))}
      </div>

      <style jsx>{`
        .marquee {
          animation: slide 46s linear infinite;
        }
        @keyframes slide {
          from {
            transform: translateX(0);
          }
          to {
            transform: translateX(-33.333%);
          }
        }
        :global([dir='rtl']) .marquee {
          animation-name: slideRtl;
        }
        @keyframes slideRtl {
          from {
            transform: translateX(0);
          }
          to {
            transform: translateX(33.333%);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .marquee {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}
