import type { MetadataRoute } from 'next';
import { sql } from '@vercel/postgres';
import { getSiteUrl } from '@/app/lib/site-url';
import { ensureDynamicPricingSchema } from '@/app/lib/pricing-schema';
import { ROUTE_PAIRS } from '@/app/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = ROUTE_PAIRS.flatMap((pair) => {
    const esUrl = pair.es === '/' ? baseUrl : `${baseUrl}${pair.es}`;
    const enUrl = `${baseUrl}${pair.en}`;
    const priority = pair.es === '/' ? 1.0 : 0.9;
    const alternates = {
      languages: {
        'es-CO': esUrl,
        'en-US': enUrl,
      },
    };

    return [
      {
        url: esUrl,
        lastModified: now,
        changeFrequency: 'daily',
        priority,
        alternates,
      },
      {
        url: enUrl,
        lastModified: now,
        changeFrequency: 'daily',
        priority,
        alternates,
      },
    ];
  });

  try {
    await ensureDynamicPricingSchema();
    const result = await sql<{ id: string; created_at: string | Date | null }>`
      SELECT id, created_at
      FROM properties
      WHERE COALESCE(is_published, true) = true
      ORDER BY created_at DESC
    `;

    const propertyEntries: MetadataRoute.Sitemap = result.rows.flatMap((row) => {
      const esUrl = `${baseUrl}/alojamientos/${row.id}`;
      const enUrl = `${baseUrl}/en/alojamientos/${row.id}`;
      const lastModified = row.created_at ? new Date(row.created_at) : now;
      const alternates = {
        languages: {
          'es-CO': esUrl,
          'en-US': enUrl,
        },
      };

      return [
        {
          url: esUrl,
          lastModified,
          changeFrequency: 'weekly',
          priority: 0.8,
          alternates,
        },
        {
          url: enUrl,
          lastModified,
          changeFrequency: 'weekly',
          priority: 0.8,
          alternates,
        },
      ];
    });

    return [...staticEntries, ...propertyEntries];
  } catch (error) {
    console.error('Error al generar sitemap dinámico de alojamientos:', error);
    return staticEntries;
  }
}
