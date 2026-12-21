import type { MetadataRoute } from 'next';
import { sql } from '@vercel/postgres';
import { getSiteUrl } from '@/app/lib/site-url';
import { ensureDynamicPricingSchema } from '@/app/lib/pricing-schema';

export const dynamic = 'force-dynamic';

const STATIC_PUBLIC_ROUTES: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
  priority: number;
}> = [
  { path: '/', changeFrequency: 'daily', priority: 1.0 },
  { path: '/Apartamentos', changeFrequency: 'daily', priority: 0.9 },
  { path: '/Cabanas', changeFrequency: 'daily', priority: 0.9 },
  { path: '/Casas', changeFrequency: 'daily', priority: 0.9 },
  { path: '/Fincas', changeFrequency: 'daily', priority: 0.9 },
  { path: '/Habitaciones', changeFrequency: 'daily', priority: 0.9 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = STATIC_PUBLIC_ROUTES.map((route) => ({
    url: route.path === '/' ? baseUrl : `${baseUrl}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  try {
    await ensureDynamicPricingSchema();
    const result = await sql<{ id: string; created_at: string | Date | null }>`
      SELECT id, created_at
      FROM properties
      WHERE COALESCE(is_published, true) = true
      ORDER BY created_at DESC
    `;

    const propertyEntries: MetadataRoute.Sitemap = result.rows.map((row) => ({
      url: `${baseUrl}/alojamientos/${row.id}`,
      lastModified: row.created_at ? new Date(row.created_at) : now,
      changeFrequency: 'weekly',
      priority: 0.8,
    }));

    return [...staticEntries, ...propertyEntries];
  } catch (error) {
    console.error('Error al generar sitemap dinámico de alojamientos:', error);
    return staticEntries;
  }
}
