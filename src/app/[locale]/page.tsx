import { getDict, isLocale, type Locale } from '@/lib/i18n';
import { anonClient } from '@/lib/supabase/server';
import { PRODUCT_SELECT, mapDbProductToProduct, type DbProductRow } from '@/lib/supabase/mappers';
import Hero from '@/components/Hero';
import Marquee from '@/components/home/Marquee';
import CollectionPreview from '@/components/home/CollectionPreview';
import StoryTeaser from '@/components/home/StoryTeaser';

export const revalidate = 60;

export default async function HomePage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  const t = getDict(locale);

  const { data, error } = await anonClient()
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('featured', true)
    .limit(4);
  if (error) throw new Error(`home: failed to load featured products — ${error.message}`);

  const featured = ((data ?? []) as unknown as DbProductRow[]).map(mapDbProductToProduct);

  return (
    <>
      <Hero locale={locale} />
      <Marquee locale={locale} />
      <CollectionPreview locale={locale} featured={featured} />
      <StoryTeaser locale={locale} />

      {/* closing statement */}
      <section className="container-aura pb-28 md:pb-40">
        <div className="rule mb-16" />
        <p className="display max-w-4xl text-[9vw] leading-tight2 text-bone/85 sm:text-[7vw] md:text-[4.2vw] lg:text-[3.4rem]">
          {t.about.closing}
        </p>
      </section>
    </>
  );
}
