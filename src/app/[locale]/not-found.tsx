import Link from 'next/link';
import { getDict } from '@/lib/i18n';

export default function NotFound() {
  // Root-level not-found renders outside the [locale] params, so default to English copy.
  const t = getDict('en');

  return (
    <div className="container-aura flex min-h-[80svh] flex-col justify-center pb-32 pt-36">
      <p className="display text-[26vw] leading-crush text-bone/[0.07] md:text-[15rem]">
        {t.notFound.code}
      </p>
      <div className="-mt-[6vw] md:-mt-20">
        <h1 className="display text-[11vw] text-bone sm:text-[8vw] md:text-[4rem]">
          {t.notFound.title}
        </h1>
        <p className="mt-6 max-w-md text-[14px] leading-relaxed text-bone-dim">{t.notFound.body}</p>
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
  );
}
