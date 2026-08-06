import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { arabic, body, display } from '@/lib/fonts';
import { dir, getDict, isLocale, locales, type Locale } from '@/lib/i18n';
import SmoothScroll from '@/components/SmoothScroll';
import LivingBackground from '@/components/LivingBackground';
import ScrollProgressLine from '@/components/ScrollProgressLine';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import WhatsAppButton from '@/components/WhatsAppButton';
import Toaster from '@/components/Toaster';
import Analytics from '@/components/Analytics';

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  const locale = isLocale(params.locale) ? params.locale : 'en';
  const t = getDict(locale);
  const isAr = locale === 'ar';
  return {
    title: { default: `AURA — ${t.tagline}`, template: '%s — AURA' },
    description: isAr
      ? 'AURA علامة ستريت وير من مصر تصنع هوديز وتي شيرت ثقيلة بكميات محدودة لا تتكرر.'
      : 'AURA is a small streetwear label from Egypt making heavyweight hoodies and t-shirts in short, unrepeated runs.',
    alternates: {
      canonical: `/${locale}`,
      languages: { en: '/en', ar: '/ar' },
    },
    openGraph: {
      title: `AURA — ${t.tagline}`,
      locale: isAr ? 'ar_EG' : 'en_EG',
      type: 'website',
    },
  };
}

export default function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { locale: string };
}) {
  if (!isLocale(params.locale)) notFound();
  const locale = params.locale as Locale;
  const t = getDict(locale);

  return (
    <html
      lang={locale}
      dir={dir(locale)}
      className={`${display.variable} ${body.variable} ${arabic.variable}`}
    >
      <body className="relative min-h-screen bg-ink text-bone">
        <Analytics />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[200] focus:bg-brass focus:px-4 focus:py-2 focus:text-ink"
        >
          {t.common.skipToContent}
        </a>

        <SmoothScroll>
          <LivingBackground />
          <ScrollProgressLine />
          <Header locale={locale} />
          <main id="main" className="relative z-10">
            {children}
          </main>
          <Footer locale={locale} />
        </SmoothScroll>

        <WhatsAppButton locale={locale} />
        <Toaster />
      </body>
    </html>
  );
}
