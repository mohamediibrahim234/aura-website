'use client';

import { useEffect, useRef } from 'react';

interface Mote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  a: number;
  tw: number;
  plane: number;
}

/** Depth planes drift at different scroll speeds — this is what stops the page reading as a flat backdrop. */
const PLANES = [
  { count: 0.55, speed: 0.16, size: [0.4, 1.0], alpha: [0.05, 0.16] },
  { count: 0.3, speed: 0.42, size: [0.8, 1.8], alpha: [0.1, 0.28] },
  { count: 0.15, speed: 0.82, size: [1.4, 3.0], alpha: [0.16, 0.42] },
];

export default function LivingBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let motes: Mote[] = [];
    let raf = 0;
    let running = true;

    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    let scrollY = window.scrollY;

    const rand = (a: number, b: number) => a + Math.random() * (b - a);

    function build() {
      const area = w * h;
      // ~1 mote per 9000 css px, capped so low-end phones stay smooth
      const budget = Math.min(260, Math.max(70, Math.round(area / 9000)));
      motes = [];
      PLANES.forEach((p, pi) => {
        const n = Math.round(budget * p.count);
        for (let i = 0; i < n; i++) {
          motes.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: rand(p.size[0], p.size[1]),
            vx: rand(-0.09, 0.09),
            vy: rand(-0.16, -0.03),
            a: rand(p.alpha[0], p.alpha[1]),
            tw: Math.random() * Math.PI * 2,
            plane: pi,
          });
        }
      });
    }

    const cv = canvas;
    const cx = ctx;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      cv.width = Math.floor(w * dpr);
      cv.height = Math.floor(h * dpr);
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    }

    function draw() {
      if (!running) return;
      ctx!.clearRect(0, 0, w, h);

      pointer.x += (pointer.tx - pointer.x) * 0.045;
      pointer.y += (pointer.ty - pointer.y) * 0.045;

      const px = (pointer.x - 0.5) * 2;
      const py = (pointer.y - 0.5) * 2;

      for (const m of motes) {
        const plane = PLANES[m.plane];

        m.x += m.vx;
        m.y += m.vy;
        m.tw += 0.012;

        // wrap
        if (m.y < -8) {
          m.y = h + 8;
          m.x = Math.random() * w;
        }
        if (m.x < -8) m.x = w + 8;
        if (m.x > w + 8) m.x = -8;

        // scroll parallax + cursor push, per depth plane
        const oy = -(scrollY * plane.speed * 0.06) % (h + 16);
        const ox = px * plane.speed * 26;
        const oyy = py * plane.speed * 16;

        let y = m.y + oy + oyy;
        if (y < -8) y += h + 16;
        if (y > h + 8) y -= h + 16;

        const twinkle = 0.72 + Math.sin(m.tw) * 0.28;
        ctx!.globalAlpha = m.a * twinkle;
        ctx!.beginPath();
        ctx!.arc(m.x + ox, y, m.r, 0, Math.PI * 2);
        ctx!.fillStyle = m.plane === 2 ? '#E0C286' : '#C2A15C';
        ctx!.fill();
      }
      ctx!.globalAlpha = 1;

      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${px * 34}px, ${
          py * 26 - scrollY * 0.04
        }px, 0)`;
      }

      raf = requestAnimationFrame(draw);
    }

    const onScroll = () => {
      scrollY = window.scrollY;
    };
    const onPointer = (e: PointerEvent) => {
      pointer.tx = e.clientX / window.innerWidth;
      pointer.ty = e.clientY / window.innerHeight;
    };
    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!running) {
        running = true;
        raf = requestAnimationFrame(draw);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    if (reduced) {
      // one static frame, no loop
      running = false;
      ctx.clearRect(0, 0, w, h);
      for (const m of motes) {
        ctx.globalAlpha = m.a;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = '#C2A15C';
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      raf = requestAnimationFrame(draw);
    }

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* slow parallax gradient glow */}
      <div
        ref={glowRef}
        className="absolute -inset-[20%] will-change-transform"
        style={{
          background:
            'radial-gradient(52% 42% at 26% 18%, rgba(194,161,92,0.13) 0%, rgba(194,161,92,0.04) 38%, transparent 68%),' +
            'radial-gradient(46% 40% at 82% 72%, rgba(140,110,70,0.10) 0%, transparent 62%)',
        }}
      />

      {/* gold dust, 3 depth planes */}
      <canvas ref={canvasRef} className="absolute inset-0" />

      {/* vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 90% at 50% 45%, transparent 42%, rgba(0,0,0,0.55) 100%)',
        }}
      />

      {/* film grain */}
      <div className="absolute inset-0 opacity-[0.16] mix-blend-overlay grain-layer" />

      <style jsx>{`
        .grain-layer {
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E");
          background-size: 180px 180px;
          animation: grainShift 900ms steps(3) infinite;
        }
        @keyframes grainShift {
          0% {
            transform: translate3d(0, 0, 0);
          }
          33% {
            transform: translate3d(-3%, 2%, 0);
          }
          66% {
            transform: translate3d(2%, -3%, 0);
          }
          100% {
            transform: translate3d(0, 0, 0);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .grain-layer {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}
