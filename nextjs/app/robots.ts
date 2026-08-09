import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

const PRIVATE_ROUTES = [
  '/analytics',
  '/billing',
  '/expenses',
  '/platform',
  '/pos',
  '/products',
  '/purchase',
  '/sales',
  '/settings',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: PRIVATE_ROUTES,
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
