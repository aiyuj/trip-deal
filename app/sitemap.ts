import type { MetadataRoute } from 'next';
import { themes } from '@/data/themes';
import { destinations } from '@/data/destinations';

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://example.com';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: BASE, changeFrequency: 'daily', priority: 1 },
    { url: `${BASE}/japan`, changeFrequency: 'daily', priority: 0.9 },
    ...Object.keys(themes).map(s => ({ url: `${BASE}/theme/${s}`, changeFrequency: 'daily' as const, priority: 0.8 })),
    ...Object.keys(destinations).map(i => ({ url: `${BASE}/d/${i}`, changeFrequency: 'weekly' as const, priority: 0.6 })),
  ];
}
