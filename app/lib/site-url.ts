const DEFAULT_PRODUCTION_URL = 'https://alquiler-vacacional.vercel.app';

function normalizeBaseUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function getSiteUrl(): string {
  return (
    normalizeBaseUrl(process.env.NEXT_PUBLIC_SITE_URL) ||
    normalizeBaseUrl(process.env.NEXT_PUBLIC_APP_URL) ||
    normalizeBaseUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    DEFAULT_PRODUCTION_URL
  );
}

export function toAbsoluteUrl(urlOrPath: string): string {
  const trimmed = (urlOrPath || '').trim();
  if (!trimmed) return getSiteUrl();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${getSiteUrl()}${normalizedPath}`;
}

export function buildSocialDescription(
  rawDescription: string | null | undefined,
  fallback: string,
  maxLength = 165
): string {
  const cleaned = String(rawDescription || '')
    .replace(/\s+/g, ' ')
    .trim();

  const source = cleaned || fallback.replace(/\s+/g, ' ').trim();
  if (source.length <= maxLength) {
    return source;
  }

  const sliced = source.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const safeCut = lastSpace > Math.floor(maxLength * 0.6) ? sliced.slice(0, lastSpace) : sliced;
  return `${safeCut.replace(/[,;:.!?-]+$/, '').trim()}…`;
}
