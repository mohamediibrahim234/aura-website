'use client';

import { useEffect, useRef } from 'react';

/** Thin brass line down one edge that tracks scroll — the recurring signature element. */
export default function ScrollProgressLine() {
  const fillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (fillRef.current) fillRef.current.style.transform = `scaleY(${p})`;
      raf = 0;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed bottom-0 end-0 top-0 z-[60] hidden w-px bg-bone/[0.07] md:block"
    >
      <div
        ref={fillRef}
        className="h-full w-full origin-top will-change-transform"
        style={{
          background: 'linear-gradient(to bottom, rgba(194,161,92,0), #C2A15C 22%, #E0C286 100%)',
          boxShadow: '0 0 12px rgba(194,161,92,0.55)',
        }}
      />
    </div>
  );
}
