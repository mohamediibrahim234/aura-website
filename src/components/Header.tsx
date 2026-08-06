'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getDict, type Locale } from '@/lib/i18n';
import { useCart } from '@/store/useCart';
import { useShop } from '@/store/useShop';
import { cartCount } from '@/lib/shop';
import { Bag, Cross } from './Icons';

export default function Header({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const lines = useCart((s) => s.lines);
  const user = useShop((s) => s.user);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const count = mounted ? cartCount(lines) : 0;

  // swap the locale segment, keep the rest of the path
  const other: Locale = locale === 'en' ? 'ar' : 'en';
  const otherPath = pathname.replace(/^\/(en|ar)/, `/${other}`) || `/${other}`;

  const nav = [
    { href: `/${locale}/shop`, label: t.nav.shop },
    { href: `/${locale}/about`, label: t.nav.about },
    { href: `/${locale}/contact`, label: t.nav.contact },
  ];

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-[100] transition-[background-color,backdrop-filter,border-color] duration-500 ${
          scrolled || open
            ? 'border-b border-bone/[0.08] bg-ink/85 backdrop-blur-md'
            : 'border-b border-transparent'
        }`}
      >
        <div className="container-aura flex h-[68px] items-center justify-between md:h-[76px]">
          <Link
            href={`/${locale}`}
            className="wordmark font-display text-[19px] font-semibold tracking-[0.34em] text-bone md:text-[21px]"
            aria-label="AURA"
          >
            AURA
          </Link>

          <nav className="hidden items-center gap-10 md:flex">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`link-underline font-body text-[11px] uppercase tracking-wide2 transition-colors ${
                  pathname === n.href ? 'text-brass' : 'text-bone-dim hover:text-bone'
                }`}
              >
                {n.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-5 md:gap-7">
            <Link
              href={otherPath}
              lang={other}
              className="font-body text-[11px] uppercase tracking-wide2 text-bone-dim transition-colors hover:text-brass"
            >
              {t.common.langSwitch}
            </Link>

            <Link
              href={`/${locale}/account`}
              className="hidden font-body text-[11px] uppercase tracking-wide2 text-bone-dim transition-colors hover:text-brass sm:block"
            >
              {mounted && user ? user.name.split(' ')[0] : t.nav.account}
            </Link>

            <Link
              href={`/${locale}/cart`}
              className="relative text-bone transition-colors hover:text-brass"
              aria-label={`${t.nav.cart} (${count})`}
            >
              <Bag />
              {count > 0 && (
                <span className="absolute -end-2 -top-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-brass px-1 text-[10px] font-semibold text-ink">
                  {count}
                </span>
              )}
            </Link>

            <button
              onClick={() => setOpen((v) => !v)}
              className="text-bone md:hidden"
              aria-label={open ? t.nav.close : t.nav.menu}
              aria-expanded={open}
            >
              {open ? (
                <Cross className="h-5 w-5" />
              ) : (
                <span className="block space-y-[5px]">
                  <span className="block h-px w-6 bg-current" />
                  <span className="block h-px w-6 bg-current" />
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* mobile drawer */}
      <div
        className={`fixed inset-0 z-[95] bg-ink transition-opacity duration-500 md:hidden ${
          open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <nav className="container-aura flex h-full flex-col justify-center gap-2">
          {[...nav, { href: `/${locale}/account`, label: t.nav.account }].map((n, i) => (
            <Link
              key={n.href}
              href={n.href}
              className="display block py-2 text-[13vw] text-bone transition-colors hover:text-brass"
              style={{
                transitionDelay: open ? `${120 + i * 60}ms` : '0ms',
                opacity: open ? 1 : 0,
                transform: open ? 'translateY(0)' : 'translateY(18px)',
                transitionProperty: 'opacity, transform, color',
                transitionDuration: '600ms',
                transitionTimingFunction: 'cubic-bezier(0.16,1,0.3,1)',
              }}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}
