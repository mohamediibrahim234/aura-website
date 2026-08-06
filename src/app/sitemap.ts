import type { MetadataRoute } from 'next';
import { locales } from '@/lib/i18n';
import { seedProducts } from '@/lib/seed';

const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://aura.example';

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ['', '/shop', '/about', '/contact'];

  const pages = locales.flatMap((l) =>
    routes.map((r) => ({
      url: `${BASE}/${l}${r}`,
      lastModified: new Date(),
      priority: r === '' ? 1 : 0.8,
    }))
  );

  const products = locales.flatMap((l) =>
    seedProducts.map((p) => ({
      url: `${BASE}/${l}/product/${p.slug}`,
      lastModified: new Date(),
      priority: 0.7,
    }))
  );

  return [...pages, ...products];
}
