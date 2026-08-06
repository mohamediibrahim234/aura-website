import type { Metadata } from 'next';
import { getDict, isLocale, type Locale } from '@/lib/i18n';
import ShopClient from './ShopClient';

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  const t = getDict(locale);
  return {
    title: t.shop.title,
    description:
      locale === 'ar'
        ? 'تصفّح مجموعة AURA من الهوديز والتي شيرت الثقيلة. كميات محدودة، شحن لكل محافظات مصر.'
        : 'Browse the AURA collection of heavyweight hoodies and t-shirts. Limited runs, shipped across Egypt.',
  };
}

export default function ShopPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  return <ShopClient locale={locale} />;
}
