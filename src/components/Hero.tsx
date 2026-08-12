'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Locale } from '@/lib/i18n';
import { getDict } from '@/lib/i18n';
import { useIsomorphicLayoutEffect } from '@/lib/useIsomorphicLayoutEffect';

export default function Hero({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const rootRef = useRef<HTMLElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hoodieRef = useRef<HTMLDivElement>(null);
  const teeRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);

  // Layout effect, not useEffect. `pin: true` wraps this section in a .pin-spacer div;
  // the revert that unwraps it has to run before React detaches the node, or client-side
  // navigation away from the homepage dies with a removeChild NotFoundError.
  useIsomorphicLayoutEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      gsap.set(teeRef.current, { autoAlpha: 0, filter: 'blur(18px)', scale: 1.04 });

      // --- ENTRANCE: single-piece scale-in with a soft overshoot, on load ---
      // These are flat product shots, so the garment arrives as one object rather than
      // assembling from parts.
      gsap.fromTo(
        stageRef.current,
        { scale: 0.85, autoAlpha: 0, y: 18 },
        { scale: 1, autoAlpha: 1, y: 0, duration: 1.7, ease: 'back.out(1.7)', delay: 0.15 }
      );

      // --- SCROLL: pinned rotation, then the blur-dissolve into the tee ---
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: rootRef.current,
          start: 'top top',
          end: '+=240%',
          pin: true,
          scrub: 1.1,
          anticipatePin: 1,
        },
        defaults: { ease: 'power3.out' },
      });

      // slow 3D drift through the pin
      tl.to(stageRef.current, { rotateY: 14, rotateX: -5, duration: 2.2, ease: 'sine.inOut' }, 0);

      // blur-dissolve hoodie -> tee
      tl.to(
        hoodieRef.current,
        { autoAlpha: 0, filter: 'blur(22px)', scale: 0.97, duration: 1.5, ease: 'power2.inOut' },
        2.2
      );
      tl.to(
        teeRef.current,
        { autoAlpha: 1, filter: 'blur(0px)', scale: 1, duration: 1.6, ease: 'power2.out' },
        2.35
      );
      tl.to(stageRef.current, { rotateY: 0, rotateX: 0, duration: 1.6, ease: 'expo.out' }, 2.35);

      // Trailing hold. Without it the cross-fade lands exactly on the pin end and the tee
      // is scrolled away the instant it arrives; this leaves it on screen for the last
      // third of the pin.
      tl.to(stageRef.current, { rotateY: -6, duration: 2.2, ease: 'sine.inOut' }, 4.1);

      // copy drifts up and dims as the garment takes over
      tl.to(copyRef.current, { yPercent: -18, autoAlpha: 0.25, duration: 3, ease: 'none' }, 1.2);

      // --- mouse parallax, fully independent of scroll ---
      const onMove = (e: PointerEvent) => {
        const nx = e.clientX / window.innerWidth - 0.5;
        const ny = e.clientY / window.innerHeight - 0.5;
        gsap.to(tiltRef.current, {
          rotateY: nx * 11,
          rotateX: -ny * 8,
          x: nx * 22,
          y: ny * 14,
          duration: 1.1,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      };
      window.addEventListener('pointermove', onMove, { passive: true });
      return () => window.removeEventListener('pointermove', onMove);
    }, rootRef);

    return () => ctx.revert();
  }, []);

  // The two shots have slightly different aspect ratios, so they sit in a shared
  // square box with object-contain — that keeps them registered for the cross-fade.
  const layer = 'absolute inset-0 h-full w-full object-contain will-change-transform';

  return (
    <section
      ref={rootRef}
      className="relative z-10 flex h-[100svh] w-full items-center overflow-hidden"
    >
      {/* Seedance smoke — atmosphere only. Kept low and masked away from the type
          so it reads as air in the room, not as a background image. */}
      <div aria-hidden className="absolute inset-0 overflow-hidden">
        <video
          className="absolute left-1/2 top-1/2 h-full w-full -translate-x-1/2 -translate-y-1/2 object-cover
                     opacity-[0.17] mix-blend-screen"
          style={{
            WebkitMaskImage:
              'radial-gradient(70% 60% at 68% 52%, #000 0%, rgba(0,0,0,0.5) 48%, transparent 78%)',
            maskImage:
              'radial-gradient(70% 60% at 68% 52%, #000 0%, rgba(0,0,0,0.5) 48%, transparent 78%)',
          }}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
        >
          <source src="/video/smoke.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 bg-gradient-to-b from-ink/60 via-transparent to-ink" />
      </div>

      {/* brass key light so the near-black garment separates from the near-black page */}
      <div
        aria-hidden
        className="absolute inset-0 z-[5]"
        style={{
          background:
            'radial-gradient(38% 46% at 66% 46%, rgba(194,161,92,0.18) 0%, rgba(194,161,92,0.05) 45%, transparent 72%)',
        }}
      />

      {/* ---- GARMENT STAGE ----
           Desktop sets the garment beside the headline. On mobile there is no room for
           that, so it is anchored to the bottom and the copy to the top — overlapping them
           makes both the type and the flame logo unreadable. */}
      <div className="perspective-hero absolute inset-0 z-10 flex items-end justify-center pb-4 md:items-center md:justify-end md:pb-0 md:pe-[5%]">
        <div
          ref={tiltRef}
          className="preserve-3d flex h-full w-full items-end justify-center will-change-transform md:items-center md:justify-end"
        >
          <div
            ref={stageRef}
            className="preserve-3d relative aspect-square h-[42%] will-change-transform sm:h-[46%] md:h-[76%]"
          >
            <div ref={hoodieRef} className="absolute inset-0">
              <img
                src="/images/aura-hoodie-real.webp"
                alt={
                  locale === 'ar'
                    ? 'هودي AURA الثقيل بشعار اللهب'
                    : 'AURA heavyweight flame-logo hoodie'
                }
                className={`${layer} garment-shadow`}
                fetchPriority="high"
              />
            </div>

            <div ref={teeRef} className="absolute inset-0">
              <img
                src="/images/aura-tshirt-real.webp"
                alt={
                  locale === 'ar' ? 'تي شيرت AURA بشعار اللهب' : 'AURA flame-logo t-shirt'
                }
                className={`${layer} garment-shadow`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ---- COPY ---- */}
      <div
        ref={copyRef}
        className="container-aura relative z-20 w-full self-start pt-24 md:self-center md:pt-0"
      >
        <div className="max-w-[46rem]">
          <p className="eyebrow mb-4 md:mb-8">{t.hero.eyebrow}</p>
          <h1 className="display text-bone">
            <span className="block text-[16vw] sm:text-[15vw] md:text-[11.5vw] lg:text-[9.5rem]">
              {t.hero.line1}
            </span>
            {t.hero.line2 ? (
              <span className="block ps-[0.12em] text-[16vw] text-bone/45 sm:text-[15vw] md:text-[11.5vw] lg:text-[9.5rem]">
                {t.hero.line2}
              </span>
            ) : null}
            <span
              className="block text-[16vw] sm:text-[15vw] md:text-[11.5vw] lg:text-[9.5rem]"
              style={{
                background: 'linear-gradient(96deg,#E0C286 0%,#C2A15C 42%,#8E7338 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
              }}
            >
              {t.hero.line3}
            </span>
          </h1>

          <p className="mt-5 max-w-md text-[13px] leading-relaxed text-bone-dim md:mt-10 md:text-[15px]">
            {t.hero.sub}
          </p>

          <div className="mt-6 flex items-center gap-5 md:mt-10">
            <Link href={`/${locale}/shop`} className="btn-brass">
              {t.hero.cta}
            </Link>
          </div>
        </div>
      </div>

      {/* scroll cue — sits on the end edge, clear of the floating WhatsApp button */}
      <div className="absolute bottom-8 z-20 hidden w-full md:block">
        <div className="container-aura flex items-center justify-end gap-4">
          <span className="relative block h-px w-24 overflow-hidden bg-bone/15">
            <span className="scroll-dash absolute inset-y-0 w-1/3 bg-brass" />
          </span>
          <span className="eyebrow !text-bone-faint">{t.hero.scroll}</span>
        </div>
      </div>

      <style jsx>{`
        .scroll-dash {
          animation: dash 2.6s cubic-bezier(0.16, 1, 0.3, 1) infinite;
        }
        @keyframes dash {
          0% {
            transform: translateX(-110%);
          }
          60%,
          100% {
            transform: translateX(330%);
          }
        }
        :global([dir='rtl']) .scroll-dash {
          animation-name: dashRtl;
        }
        @keyframes dashRtl {
          0% {
            transform: translateX(110%);
          }
          60%,
          100% {
            transform: translateX(-330%);
          }
        }
      `}</style>
    </section>
  );
}
