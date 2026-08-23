'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getDict, type Locale } from '@/lib/i18n';
import { useShop } from '@/store/useShop';
import { formatPrice } from '@/lib/shop';
import type { Order } from '@/lib/types';
import PageHeading from '@/components/PageHeading';

const STATUS_TONE: Record<string, string> = {
  pending: 'text-bone-dim border-bone/20',
  paid: 'text-brass border-brass/40',
  shipped: 'text-brass border-brass/40',
  completed: 'text-brass-bright border-brass/60',
  cancelled: 'text-bone-faint border-bone/12',
};

export default function AccountClient({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const user = useShop((s) => s.user);
  const logout = useShop((s) => s.logout);
  const myOrderNumbers = useShop((s) => s.myOrderNumbers);

  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  // See the comment on `myOrderNumbers` in useShop.ts: this only ever asks for orders
  // THIS browser recorded placing, never "everything for this email" — orders now live
  // in one shared table, and the latter would let anyone browse another customer's
  // order history just by knowing their email.
  useEffect(() => {
    if (!mounted || !user || myOrderNumbers.length === 0) {
      setLoadingOrders(false);
      return;
    }
    let cancelled = false;
    fetch('/api/orders/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderNumbers: myOrderNumbers }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) {
          setOrders(data.orders ?? []);
          setLoadingOrders(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingOrders(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mounted, user, myOrderNumbers]);

  if (!mounted) {
    return (
      <div className="container-aura pb-32">
        <PageHeading title={t.account.title} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container-aura pb-32">
        <PageHeading title={t.account.title} />
        <div className="flex flex-col items-start gap-5 border border-bone/[0.08] px-8 py-20 md:px-16">
          <p className="display text-[8vw] text-bone/70 md:text-[2.6rem]">{t.auth.login}</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <Link href={`/${locale}/login`} className="btn-brass">
              {t.auth.login}
            </Link>
            <Link href={`/${locale}/signup`} className="btn-ghost">
              {t.auth.signup}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-aura pb-32">
      <div className="pb-12 pt-36 md:pb-16 md:pt-44">
        <p className="eyebrow mb-6">
          {t.account.hello}, {user.name}
        </p>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h1 className="display text-[13vw] text-bone sm:text-[9vw] md:text-[5.2vw] lg:text-[4.4rem]">
            {t.account.title}
          </h1>
          <button
            onClick={logout}
            className="link-underline text-[11px] uppercase tracking-wide2 text-bone-dim"
          >
            {t.auth.logout}
          </button>
        </div>
      </div>

      <h2 className="eyebrow mb-7">{t.account.orders}</h2>

      {loadingOrders ? (
        <div className="border border-bone/[0.08] px-8 py-16 text-[14px] text-bone-faint md:px-14 md:py-20">
          {t.account.loading}
        </div>
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-start gap-4 border border-bone/[0.08] px-8 py-16 md:px-14 md:py-20">
          <p className="text-[18px] text-bone/80">{t.account.noOrders}</p>
          <p className="text-[14px] text-bone-faint">{t.account.noOrdersHint}</p>
          <Link href={`/${locale}/shop`} className="btn-ghost mt-4">
            {t.cart.emptyCta}
          </Link>
        </div>
      ) : (
        <ul className="border-t border-bone/[0.1]">
          {orders.map((o) => (
            <li key={o.id} className="border-b border-bone/[0.1] py-6">
              <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
                <div className="flex items-center gap-4">
                  <div className="flex -space-x-3 rtl:space-x-reverse">
                    {o.items.slice(0, 3).map((it, i) => (
                      <span key={i} className="card-paper h-14 w-12 ring-1 ring-ink">
                        <img src={it.image} alt="" className="h-full w-full object-contain p-1" />
                      </span>
                    ))}
                  </div>
                  <div>
                    <p className="text-[14px] text-bone">{o.id}</p>
                    <p className="mt-1 text-[12px] text-bone-faint">
                      {new Date(o.createdAt).toLocaleDateString(
                        locale === 'ar' ? 'ar-EG' : 'en-GB',
                        { day: 'numeric', month: 'short', year: 'numeric' }
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-6">
                  <span
                    className={`border px-3 py-1.5 text-[10px] uppercase tracking-wide2 ${
                      STATUS_TONE[o.status]
                    }`}
                  >
                    {t.status[o.status]}
                  </span>
                  <span className="text-[15px] text-brass">{formatPrice(o.total, locale)}</span>
                  <Link
                    href={`/${locale}/order/${o.id}`}
                    className="link-underline text-[11px] uppercase tracking-wide2 text-bone-dim"
                  >
                    {t.account.details}
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
