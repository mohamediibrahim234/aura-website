'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getDict, type Locale } from '@/lib/i18n';
import { useShop } from '@/store/useShop';
import { formatPrice } from '@/lib/shop';
import { WHATSAPP_NUMBER } from '@/lib/seed';
import PageHeading from '@/components/PageHeading';

export default function OrderClient({ locale, id }: { locale: Locale; id: string }) {
  const t = getDict(locale);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const order = useShop((s) => s.orders.find((o) => o.id === id));

  if (!mounted) {
    return (
      <div className="container-aura pb-32">
        <PageHeading title={t.confirm.title} />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="container-aura pb-32">
        <PageHeading title={t.notFound.title} sub={t.notFound.body} />
        <Link href={`/${locale}/shop`} className="btn-brass">
          {t.notFound.cta}
        </Link>
      </div>
    );
  }

  const date = new Date(order.createdAt).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="container-aura pb-32">
      <div className="pb-12 pt-36 md:pb-16 md:pt-44">
        <p className="eyebrow mb-6">{t.confirm.thanks}</p>
        <h1 className="display text-[13vw] text-bone sm:text-[9vw] md:text-[5.6vw] lg:text-[4.8rem]">
          {t.confirm.title}
        </h1>
        <p className="mt-6 max-w-lg text-[14px] leading-relaxed text-bone-dim">
          {t.confirm.body} <span className="text-brass">{order.address.email}</span>
        </p>
      </div>

      <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7 xl:col-span-8">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-7 border-y border-bone/[0.1] py-8 sm:grid-cols-4">
            {[
              { k: t.confirm.orderNo, v: order.id },
              { k: t.confirm.placed, v: date },
              {
                k: t.confirm.payment,
                v:
                  order.payment === 'visa'
                    ? `${t.checkout.visa} ···· ${order.cardLast4}`
                    : t.checkout.vodafone,
              },
              { k: t.account.status, v: t.status[order.status] },
            ].map((r) => (
              <div key={r.k}>
                <dt className="text-[10px] uppercase tracking-wide2 text-bone-faint">{r.k}</dt>
                <dd className="mt-2 text-[14px] text-bone">{r.v}</dd>
              </div>
            ))}
          </dl>

          <h2 className="eyebrow mb-6 mt-10">{t.confirm.items}</h2>
          <ul className="space-y-5">
            {order.items.map((it, i) => (
              <li key={i} className="flex items-center gap-4">
                <span className="card-paper h-20 w-16 shrink-0">
                  <img src={it.image} alt="" className="h-full w-full object-contain p-1.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] text-bone">
                    {locale === 'ar' ? it.nameAr : it.nameEn}
                  </span>
                  <span className="block text-[12px] text-bone-faint">
                    {locale === 'ar' ? it.colourNameAr : it.colourNameEn} · {it.sizeLabel} ×{' '}
                    {it.qty}
                  </span>
                </span>
                <span className="shrink-0 text-[14px] text-bone-dim">
                  {formatPrice(it.unitPrice * it.qty, locale)}
                </span>
              </li>
            ))}
          </ul>

          <h2 className="eyebrow mb-4 mt-12">{t.confirm.deliverTo}</h2>
          {/* <bdi> isolates each line: a Latin address inside an RTL page otherwise gets
              its digits reordered ("12 Road 9" renders as "Road 9 12"). */}
          <address className="text-[14px] not-italic leading-[1.9] text-bone-dim">
            <bdi className="block">{order.address.fullName}</bdi>
            <bdi className="block">
              {order.address.street}, {order.address.city}
            </bdi>
            <bdi className="block">{order.address.governorate}</bdi>
            <bdi className="block">{order.address.phone}</bdi>
          </address>
        </div>

        <div className="lg:col-span-5 xl:col-span-4">
          <div className="border border-bone/[0.1] p-7 md:p-8">
            <div className="flex items-baseline justify-between">
              <span className="text-[12px] uppercase tracking-wide2 text-bone-dim">
                {t.confirm.total}
              </span>
              <span className="font-display text-[26px] text-brass">
                {formatPrice(order.total, locale)}
              </span>
            </div>

            <div className="mt-8 space-y-3">
              <Link href={`/${locale}/account`} className="btn-brass w-full">
                {t.confirm.track}
              </Link>
              <Link href={`/${locale}/shop`} className="btn-ghost w-full">
                {t.confirm.keepShopping}
              </Link>
            </div>
          </div>

          <div className="mt-6 border border-brass/20 p-7">
            <p className="text-[13px] leading-relaxed text-bone-dim">{t.confirm.supportNote}</p>
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}`}
              target="_blank"
              rel="noopener noreferrer"
              className="link-underline mt-4 inline-block text-[11px] uppercase tracking-wide2 text-brass"
            >
              {t.common.whatsapp}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
