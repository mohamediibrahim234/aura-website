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
      className="relative z-10 flex h-[100svh] w-full flex-col overflow-hidden md:flex-row md:items-center"
    >
      {/* Seedance smoke — atmosphere only. The mask follows the garment, which sits
          bottom-centre on mobile and right-of-centre on desktop; see the media query. */}
      <div aria-hidden className="absolute inset-0 overflow-hidden">
        <video
          className="smoke absolute left-1/2 top-1/2 h-full w-full -translate-x-1/2 -translate-y-1/2
                     object-cover opacity-[0.17] mix-blend-screen"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
        >
          <source src="/video/smoke.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 bg-gradient-to-b from-ink/55 via-transparent to-ink" />
      </div>

      {/* Brass key light, so a near-black garment separates from a near-black page. It has
          to sit where the garment actually is, which differs per breakpoint. */}
      <div aria-hidden className="keylight absolute inset-0 z-[5]" />

      {/* ---- COPY ----
           Mobile rhythm is a deliberate 4-step scale rather than even gaps: the eyebrow
           sits tight to the headline it labels, the sub-line gets a wider gap, and the CTA
           wider still, so the block reads as three groups instead of four stacked items.
           Sizes are clamped so a 320px phone and a 430px phone both stay in proportion. */}
      <div
        ref={copyRef}
        className="container-aura relative z-20 w-full flex-none
                   pt-[calc(env(safe-area-inset-top)+clamp(4.5rem,10svh,6rem))]
                   pb-[clamp(1.5rem,4svh,2.75rem)]
                   md:absolute md:top-1/2 md:z-20 md:-translate-y-1/2 md:pb-0 md:pt-0"
      >
        <div className="max-w-[46rem]">
          <p className="eyebrow mb-[clamp(0.85rem,1.9svh,1.25rem)] md:mb-8">{t.hero.eyebrow}</p>
          <h1 className="display text-bone">
            <span className="block text-[clamp(2.5rem,min(15vw,7.1svh),4.6rem)] md:text-[11.5vw] lg:text-[9.5rem]">
              {t.hero.line1}
            </span>
            {t.hero.line2 ? (
              <span className="block ps-[0.12em] text-[clamp(2.5rem,min(15vw,7.1svh),4.6rem)] text-bone/45 md:text-[11.5vw] lg:text-[9.5rem]">
                {t.hero.line2}
              </span>
            ) : null}
            <span
              className="block text-[clamp(2.5rem,min(15vw,7.1svh),4.6rem)] md:text-[11.5vw] lg:text-[9.5rem]"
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

          <p className="mt-[clamp(1.1rem,2.4svh,1.7rem)] max-w-[30ch] text-[13.5px] leading-[1.65] text-bone-dim md:mt-10 md:max-w-md md:text-[15px]">
            {t.hero.sub}
          </p>

          <div className="mt-[clamp(1.4rem,3.2svh,2.2rem)] flex items-center gap-5 md:mt-10">
            <Link href={`/${locale}/shop`} className="btn-brass">
              {t.hero.cta}
            </Link>
          </div>
        </div>
      </div>

      {/* ---- GARMENT STAGE ----
           Mobile stacks in normal flow: the copy takes the height it needs and the garment
           takes whatever is left, so the two can never overlap and the garment can never be
           clipped by the viewport. Desktop goes back to an absolute overlay beside the type. */}
      <div
        className="perspective-hero relative z-10 flex min-h-0 w-full flex-1 items-end justify-center
                   pb-[max(1.25rem,env(safe-area-inset-bottom))]
                   md:absolute md:inset-0 md:flex-none md:items-center md:justify-end md:pb-0 md:pe-[5%]"
      >
        <div
          ref={tiltRef}
          className="preserve-3d flex h-full w-full items-end justify-center will-change-transform
                     md:items-center md:justify-end"
        >
          <div
            ref={stageRef}
            className="preserve-3d relative h-full w-full will-change-transform
                       md:aspect-square md:h-[76%] md:w-auto"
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

            {/* Hidden in CSS, not only by GSAP. With prefers-reduced-motion the effect
                returns before it can set this, and both garments render on top of each
                other — a tee sleeve over a hoodie sleeve. */}
            <div ref={teeRef} className="absolute inset-0 opacity-0">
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
        /* Mobile: garment sits bottom-centre, so the light pools under and around it and
           the smoke gathers there too. The desktop values below put both to the right,
           where the garment actually is on wide screens. Getting this wrong is what makes
           a dark garment on a dark page look flat and unlit. */
        /* Two layers: a warm pool behind the garment's upper body, and a deepening under
           it. Centred any lower, the pool lights the background beside the hem and the
           hem — the darkest part of the garment — loses its edge against it. */
        .keylight {
          background:
            radial-gradient(
              68% 30% at 50% 58%,
              rgba(194, 161, 92, 0.26) 0%,
              rgba(194, 161, 92, 0.09) 44%,
              transparent 74%
            ),
            radial-gradient(
              120% 26% at 50% 104%,
              rgba(0, 0, 0, 0.72) 0%,
              rgba(0, 0, 0, 0.34) 46%,
              transparent 78%
            );
        }
        /* Atmosphere gathers behind the garment's upper body and falls away before the
           hem. Left lower and wider, the smoke lifts the background either side of the
           hem and the darkest part of the garment stops reading as an edge. */
        .smoke {
          -webkit-mask-image: radial-gradient(
            82% 44% at 50% 56%,
            #000 0%,
            rgba(0, 0, 0, 0.5) 44%,
            transparent 78%
          );
          mask-image: radial-gradient(
            82% 44% at 50% 56%,
            #000 0%,
            rgba(0, 0, 0, 0.5) 44%,
            transparent 78%
          );
        }
        @media (min-width: 768px) {
          .keylight {
            background: radial-gradient(
              38% 46% at 66% 46%,
              rgba(194, 161, 92, 0.18) 0%,
              rgba(194, 161, 92, 0.05) 45%,
              transparent 72%
            );
          }
          .smoke {
            -webkit-mask-image: radial-gradient(
              70% 60% at 68% 52%,
              #000 0%,
              rgba(0, 0, 0, 0.5) 48%,
              transparent 78%
            );
            mask-image: radial-gradient(
              70% 60% at 68% 52%,
              #000 0%,
              rgba(0, 0, 0, 0.5) 48%,
              transparent 78%
            );
          }
        }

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
