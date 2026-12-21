import { sql } from '@vercel/postgres';
import { getSiteUrl, toAbsoluteUrl } from '@/app/lib/site-url';
import { ROUTE_PAIRS } from '@/app/lib/i18n';
import { ensureDynamicPricingSchema } from '@/app/lib/pricing-schema';

export const DEFAULT_INDEXNOW_KEY = '61f45bc880c52bb95b99248394fb0a40';
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const MAX_URLS_PER_BATCH = 10000;

export interface IndexNowResult {
  ok: boolean;
  submitted: number;
  status?: number;
  skipped?: boolean;
  reason?: string;
}

export function getIndexNowKey(): string {
  return process.env.INDEXNOW_KEY?.trim() || DEFAULT_INDEXNOW_KEY;
}

export function getIndexNowConfig() {
  const siteUrl = getSiteUrl();
  const parsed = new URL(siteUrl);
  const key = getIndexNowKey();
  const hasCustomEnvKey = Boolean(process.env.INDEXNOW_KEY?.trim());
  const keyLocation = hasCustomEnvKey
    ? `${siteUrl}/indexnow-key.txt`
    : `${siteUrl}/${key}.txt`;

  const isLocalhost =
    parsed.hostname === 'localhost' ||
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname.endsWith('.local');

  return {
    siteUrl,
    host: parsed.host,
    key,
    keyLocation,
    isLocalhost,
  };
}

export async function submitUrlsToIndexNow(
  pathsOrUrls: string[]
): Promise<IndexNowResult> {
  const config = getIndexNowConfig();
  const forceRun = process.env.INDEXNOW_FORCE === 'true';

  if (config.isLocalhost && !forceRun) {
    return {
      ok: true,
      submitted: 0,
      skipped: true,
      reason: 'Omitido en entorno local (localhost).',
    };
  }

  if (process.env.NODE_ENV !== 'production' && !forceRun) {
    return {
      ok: true,
      submitted: 0,
      skipped: true,
      reason: 'Omitido fuera de producción (NODE_ENV !== production).',
    };
  }

  const uniqueUrls = Array.from(
    new Set(
      pathsOrUrls
        .map((item) => toAbsoluteUrl(item))
        .filter((url) => {
          try {
            return new URL(url).host === config.host;
          } catch {
            return false;
          }
        })
    )
  );

  if (uniqueUrls.length === 0) {
    return { ok: true, submitted: 0, skipped: true, reason: 'Sin URLs válidas.' };
  }

  let totalSubmitted = 0;
  let lastStatus: number | undefined;

  try {
    for (let i = 0; i < uniqueUrls.length; i += MAX_URLS_PER_BATCH) {
      const batch = uniqueUrls.slice(i, i + MAX_URLS_PER_BATCH);
      const response = await fetch(INDEXNOW_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
        },
        body: JSON.stringify({
          host: config.host,
          key: config.key,
          keyLocation: config.keyLocation,
          urlList: batch,
        }),
        signal: AbortSignal.timeout(8000),
      });

      lastStatus = response.status;
      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        console.warn(
          `[IndexNow] Respuesta ${response.status} al enviar ${batch.length} URLs:`,
          errorText.slice(0, 300)
        );
        return {
          ok: false,
          submitted: totalSubmitted,
          status: response.status,
          reason: `IndexNow respondió con HTTP ${response.status}`,
        };
      }

      totalSubmitted += batch.length;
    }

    return {
      ok: true,
      submitted: totalSubmitted,
      status: lastStatus,
    };
  } catch (error: any) {
    console.warn('[IndexNow] Error enviando notificación:', error?.message || error);
    return {
      ok: false,
      submitted: totalSubmitted,
      reason: error?.message || 'Error de red al conectar con IndexNow',
    };
  }
}

export async function notifyPropertyIndexNow(propertyId: string): Promise<IndexNowResult> {
  return submitUrlsToIndexNow([
    '/',
    '/en',
    `/alojamientos/${propertyId}`,
    `/en/alojamientos/${propertyId}`,
  ]);
}

export async function submitAllSiteUrlsToIndexNow(): Promise<IndexNowResult> {
  const staticPaths = ROUTE_PAIRS.flatMap((pair) => [pair.es, pair.en]);

  await ensureDynamicPricingSchema();
  const result = await sql<{ id: string }>`
    SELECT id
    FROM properties
    WHERE COALESCE(is_published, true) = true
    ORDER BY created_at DESC
  `;

  const propertyPaths = result.rows.flatMap((row) => [
    `/alojamientos/${row.id}`,
    `/en/alojamientos/${row.id}`,
  ]);

  return submitUrlsToIndexNow([...staticPaths, ...propertyPaths]);
}
