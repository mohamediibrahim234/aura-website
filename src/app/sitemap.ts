import type { MetadataRoute } from 'next';
import { locales } from '@/lib/i18n';
import { anonClient } from '@/lib/supabase/server';

const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://aura.example';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes = ['', '/shop', '/about', '/contact'];

  const pages = locales.flatMap((l) =>
    routes.map((r) => ({
      url: `${BASE}/${l}${r}`,
      lastModified: new Date(),
      priority: r === '' ? 1 : 0.8,
    }))
  );

  // Reads the real catalogue rather than the seed data, so an admin-added product shows
  // up here — the same class of bug as the old generateStaticParams reading seed data
  // instead of the database.
  const { data } = await anonClient().from('products').select('slug');

  const products = locales.flatMap((l) =>
    (data ?? []).map((p) => ({
      url: `${BASE}/${l}/product/${p.slug}`,
      lastModified: new Date(),
      priority: 0.7,
    }))
  );

  return [...pages, ...products];
}
