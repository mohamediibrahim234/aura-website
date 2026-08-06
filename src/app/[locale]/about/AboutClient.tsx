'use client';

import Link from 'next/link';
import { getDict, type Locale } from '@/lib/i18n';
import { useShop } from '@/store/useShop';
import PageHeading from '@/components/PageHeading';
import Reveal from '@/components/Reveal';

export default function AboutClient({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const about = useShop((s) => s.about);
  const ar = locale === 'ar';

  return (
    <div className="container-aura pb-32">
      <PageHeading
        eyebrow={t.about.eyebrow}
        title={ar ? about.titleAr : about.titleEn}
        sub={ar ? about.leadAr : about.leadEn}
      />

      {/* full-bleed macro, masked into the page — no rectangle */}
      <Reveal className="relative mt-6 aspect-[21/9] overflow-hidden mask-fade-b">
        <img
          src="/texture/detail.webp"
          alt={
            ar
              ? 'تفاصيل الأسورة المضلعة وطرف الرباط النحاسي'
              : 'Macro detail of the ribbed cuff and solid brass aglet'
          }
          className="h-full w-full object-cover"
        />
      </Reveal>

      <div className="mt-24 grid gap-16 md:mt-32 md:grid-cols-12">
        <div className="md:col-span-7 md:col-start-3">
          {about.sections.map((s) => (
            <Reveal key={s.id} className="border-t border-bone/[0.1] py-12 first:border-t-0 md:py-16">
              <div className="flex gap-8 md:gap-14">
                <span className="font-display text-[12px] text-brass">{s.n}</span>
                <div>
                  <h2 className="display mb-5 text-[8vw] text-bone sm:text-[5vw] md:text-[2.4rem]">
                    {ar ? s.titleAr : s.titleEn}
                  </h2>
                  <p className="max-w-xl whitespace-pre-line text-[14px] leading-[1.9] text-bone-dim md:text-[15px]">
                    {ar ? s.bodyAr : s.bodyEn}
                  </p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>

      <Reveal className="mt-16 border-t border-bone/[0.1] pt-16">
        <p className="display max-w-3xl text-[9vw] leading-tight2 text-brass sm:text-[6vw] md:text-[3rem]">
          {ar ? about.closingAr : about.closingEn}
        </p>
        <Link href={`/${locale}/shop`} className="btn-brass mt-10">
          {t.about.cta}
        </Link>
      </Reveal>
    </div>
  );
}
