import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/app/lib/site-url';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/api/images/'],
        disallow: ['/admin', '/host', '/mis-reservas', '/mensajes', '/api/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
