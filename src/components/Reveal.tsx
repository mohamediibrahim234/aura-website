'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

interface Props {
  children: React.ReactNode;
  className?: string;
  /** stagger children instead of the wrapper itself */
  stagger?: boolean;
  y?: number;
  delay?: number;
  as?: 'div' | 'section' | 'ul' | 'li' | 'header';
}

export default function Reveal({
  children,
  className = '',
  stagger = false,
  y = 34,
  delay = 0,
  as = 'div',
}: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const targets = stagger ? Array.from(el.children) : [el];
      gsap.fromTo(
        targets,
        { y, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 1.15,
          delay,
          ease: 'expo.out',
          stagger: stagger ? 0.09 : 0,
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        }
      );
    }, ref);

    return () => ctx.revert();
  }, [stagger, y, delay]);

  const Tag = as as React.ElementType;
  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  );
}
