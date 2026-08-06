import { getDict, isLocale, type Locale } from '@/lib/i18n';
import Hero from '@/components/Hero';
import Marquee from '@/components/home/Marquee';
import CollectionPreview from '@/components/home/CollectionPreview';
import StoryTeaser from '@/components/home/StoryTeaser';

export default function HomePage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'en') as Locale;
  const t = getDict(locale);

  return (
    <>
      <Hero locale={locale} />
      <Marquee locale={locale} />
      <CollectionPreview locale={locale} />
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
