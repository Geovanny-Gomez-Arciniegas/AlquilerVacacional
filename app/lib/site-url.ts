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

/**
 * Exónimos e identificadores equivalentes para destinos internacionales bilingües (ES <-> EN).
 * Diseño sin estado (stateless) y O(1) para escalar horizontalmente en SSR / Edge / Serverless.
 */
const INTERNATIONAL_CITY_ALIASES: Record<string, readonly string[]> = {
  'ciudad de mexico': ['mexico city', 'cdmx'],
  'mexico city': ['ciudad de mexico', 'cdmx'],
  'ciudad de panama': ['panama city'],
  'panama city': ['ciudad de panama'],
  'new york': ['nueva york', 'nyc', 'new york city'],
  'new york city': ['new york', 'nueva york', 'nyc'],
  'nueva york': ['new york', 'nyc'],
  london: ['londres'],
  londres: ['london'],
  lisboa: ['lisbon'],
  lisbon: ['lisboa'],
  rome: ['roma'],
  roma: ['rome'],
  florence: ['florencia', 'firenze'],
  florencia: ['florence', 'firenze'],
  seville: ['sevilla'],
  sevilla: ['seville'],
  munich: ['munchen', 'muenchen'],
  munchen: ['munich', 'muenchen'],
  havana: ['la habana'],
  'la habana': ['havana'],
};

function normalizeLocationTokens(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Extrae variantes canónicas de una ciudad/destino (nacional o internacional):
 * - Nombre completo normalizado ("santa marta", "sao paulo")
 * - Segmentos fuera y dentro de paréntesis ("Lago de Tota (Aquitania)" -> "lago de tota", "aquitania")
 * - Raíz sin sufijos administrativos/históricos ("Cartagena de Indias" -> "cartagena", "Bogotá D.C." -> "bogota")
 * - Raíz sin artículo inicial cuando tiene >= 5 letras ("El Rodadero" -> "rodadero")
 * - Exónimos internacionales ES/EN ("Ciudad de México" <-> "Mexico City")
 */
function buildCitySearchCandidates(rawCity: string): string[] {
  const candidates = new Set<string>();
  const trimmed = rawCity.trim();
  if (!trimmed) return [];

  const rawParts = [
    trimmed,
    trimmed.replace(/\([^)]*\)/g, ' '),
    ...Array.from(trimmed.matchAll(/\(([^)]+)\)/g), (m) => m[1]),
  ];

  for (const part of rawParts) {
    const norm = normalizeLocationTokens(part);
    if (!norm) continue;
    candidates.add(norm);

    const withoutSuffix = norm
      .replace(/\b(de indias|d c|dc|city)\b$/g, '')
      .trim();
    if (withoutSuffix && withoutSuffix.length >= 4) {
      candidates.add(withoutSuffix);
    }

    const withoutLeadingArticle = (withoutSuffix || norm)
      .replace(/^(el|la|los|las|the)\s+/g, '')
      .trim();
    if (withoutLeadingArticle && withoutLeadingArticle.length >= 5) {
      candidates.add(withoutLeadingArticle);
    }
  }

  for (const candidate of Array.from(candidates)) {
    const aliases = INTERNATIONAL_CITY_ALIASES[candidate];
    if (aliases) {
      for (const alias of aliases) {
        candidates.add(alias);
      }
    }
  }

  return Array.from(candidates);
}

/**
 * Detecta con límites exactos de palabra si `title` ya menciona `city`
 * (evitando falsos positivos en municipios cortos como "Iza" dentro de "Terraza" o "Ibiza").
 */
export function titleContainsCity(
  title: string | null | undefined,
  city: string | null | undefined
): boolean {
  if (!title || !city) return false;
  const normalizedTitle = normalizeLocationTokens(title);
  if (!normalizedTitle) return false;

  const candidates = buildCitySearchCandidates(city);
  for (const candidate of candidates) {
    const pattern = new RegExp(`(?:^|\\s)${escapeRegExp(candidate)}(?:$|\\s)`);
    if (pattern.test(normalizedTitle)) {
      return true;
    }
  }
  return false;
}

/**
 * Construye `{title} · {city}` únicamente si el título aún no incluye el destino.
 * Si el país es internacional (distinto de Colombia) y tampoco aparece en el título ni en la ciudad,
 * permite opcionalmente anexarlo cuando `includeCountryWhenInternational` es true.
 */
export function buildPropertyLocationTitle(
  title: string,
  city?: string | null,
  options?: {
    separator?: string;
    country?: string | null;
    includeCountryWhenInternational?: boolean;
  }
): string {
  const cleanTitle = (title || '').trim();
  const cleanCity = (city || '').trim();
  const separator = options?.separator ?? ' · ';

  let result = cleanTitle;
  if (cleanCity && !titleContainsCity(cleanTitle, cleanCity)) {
    result = result ? `${result}${separator}${cleanCity}` : cleanCity;
  }

  if (options?.includeCountryWhenInternational && options.country) {
    const cleanCountry = options.country.trim();
    const normCountry = normalizeLocationTokens(cleanCountry);
    if (
      cleanCountry &&
      normCountry !== 'colombia' &&
      !titleContainsCity(result, cleanCountry)
    ) {
      result = `${result}, ${cleanCountry}`;
    }
  }

  return result;
}
