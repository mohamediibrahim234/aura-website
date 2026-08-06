import Link from 'next/link';
import { body, display } from '@/lib/fonts';
import { getDict } from '@/lib/i18n';

/**
 * Root-level 404. This renders OUTSIDE the [locale] layout, so it has to supply its own
 * <html>/<body> — the root layout only forwards children so that [locale] can own lang/dir.
 */
export default function RootNotFound() {
  const t = getDict('en');

  return (
    <html lang="en" dir="ltr" className={`${display.variable} ${body.variable}`}>
      <body className="bg-ink font-body text-bone">
        <div className="container-aura flex min-h-screen flex-col justify-center">
          <p className="display text-[26vw] leading-crush text-bone/[0.07] md:text-[15rem]">
            {t.notFound.code}
          </p>
          <div className="-mt-[6vw] md:-mt-20">
            <h1 className="display text-[11vw] text-bone sm:text-[8vw] md:text-[4rem]">
              {t.notFound.title}
            </h1>
            <p className="mt-6 max-w-md text-[14px] leading-relaxed text-bone-dim">
              {t.notFound.body}
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/en/shop" className="btn-brass">
                {t.notFound.cta}
              </Link>
              <Link href="/en" className="btn-ghost">
                {t.notFound.home}
              </Link>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
