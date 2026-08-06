'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getDict, type Locale } from '@/lib/i18n';
import Reveal from '../Reveal';

export default function StoryTeaser({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const wrapRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      // slow counter-parallax on the macro texture
      gsap.fromTo(
        imgRef.current,
        { yPercent: -9, scale: 1.12 },
        {
          yPercent: 9,
          scale: 1.12,
          ease: 'none',
          scrollTrigger: { trigger: wrapRef.current, start: 'top bottom', end: 'bottom top', scrub: true },
        }
      );
    }, wrapRef);
    return () => ctx.revert();
  }, []);

  const stats = [
    { k: t.home.statWeight, v: '420', u: 'gsm' },
    { k: t.home.statRun, v: '120', u: '' },
    { k: t.home.statMade, v: t.home.statMadeVal, u: '' },
  ];

  return (
    <section ref={wrapRef} className="container-aura relative py-28 md:py-44">
      {/* asymmetric editorial grid — image sits off-axis, never centred */}
      <div className="grid items-center gap-14 md:grid-cols-12 md:gap-10">
        <div className="md:col-span-6 lg:col-span-5 lg:col-start-2">
          <Reveal>
            <p className="eyebrow mb-7">{t.home.storyEyebrow}</p>
          </Reveal>
          <Reveal delay={0.06}>
            <h2 className="display whitespace-pre-line text-[13vw] text-bone sm:text-[9vw] md:text-[5.4vw] lg:text-[4.4rem]">
              {t.home.storyTitle}
            </h2>
          </Reveal>
          <Reveal delay={0.12}>
            <p className="mt-9 max-w-md text-[14px] leading-[1.85] text-bone-dim md:text-[15px]">
              {t.home.storyBody}
            </p>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="mt-5 max-w-md text-[14px] leading-[1.85] text-bone-faint md:text-[15px]">
              {t.home.storyBody2}
            </p>
          </Reveal>
          <Reveal delay={0.2}>
            <Link
              href={`/${locale}/about`}
              className="link-underline mt-10 inline-block text-[11px] uppercase tracking-wide2 text-brass"
            >
              {t.home.storyCta}
            </Link>
          </Reveal>
        </div>

        <div className="md:col-span-6 lg:col-span-5 lg:col-start-8">
          {/* masked so it bleeds into the page — no rectangle, no border */}
          <div className="relative aspect-[4/3] overflow-hidden mask-fade-edges">
            <img
              ref={imgRef}
              src="/texture/detail.webp"
              alt={
                locale === 'ar'
                  ? 'تفاصيل الأسورة المضلعة وطرف الرباط النحاسي'
                  : 'Macro detail of the ribbed cuff and solid brass aglet'
              }
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover will-change-transform"
            />
          </div>
        </div>
      </div>

      <Reveal stagger className="mt-24 grid grid-cols-3 gap-6 border-t border-bone/[0.08] pt-10">
        {stats.map((s) => (
          <div key={s.k}>
            <p className="font-display text-[26px] text-brass md:text-[38px]">
              {s.v}
              <span className="ms-1 text-[13px] text-bone-faint md:text-[15px]">{s.u}</span>
            </p>
            <p className="mt-2 text-[10px] uppercase tracking-wide2 text-bone-faint md:text-[11px]">
              {s.k}
            </p>
          </div>
        ))}
      </Reveal>
    </section>
  );
}
