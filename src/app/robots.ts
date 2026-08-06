import type { MetadataRoute } from 'next';

const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://aura.example';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/en/admin', '/ar/admin', '/en/checkout', '/ar/checkout', '/en/order', '/ar/order'],
    },
    sitemap: `${BASE}/sitemap.xml`,
  };
}
