const GOOGLE_CLOUD_TRANSLATE_ENDPOINT =
  'https://translation.googleapis.com/language/translate/v2';
const GOOGLE_PUBLIC_TRANSLATE_ENDPOINT =
  'https://translate.googleapis.com/translate_a/single';

async function translateWithCloudApi(
  text: string,
  apiKey: string
): Promise<string | null> {
  const response = await fetch(
    `${GOOGLE_CLOUD_TRANSLATE_ENDPOINT}?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        q: text,
        source: 'es',
        target: 'en',
        format: 'text',
      }),
      signal: AbortSignal.timeout(5000),
    }
  );

  if (!response.ok) return null;
  const data = (await response.json()) as {
    data?: { translations?: Array<{ translatedText?: string }> };
  };
  const translated = data?.data?.translations?.[0]?.translatedText?.trim();
  return translated || null;
}

async function translateWithGooglePublic(text: string): Promise<string | null> {
  const url = new URL(GOOGLE_PUBLIC_TRANSLATE_ENDPOINT);
  url.searchParams.set('client', 'gtx');
  url.searchParams.set('sl', 'es');
  url.searchParams.set('tl', 'en');
  url.searchParams.set('dt', 't');
  url.searchParams.set('q', text);

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) return null;
  const data = (await response.json()) as unknown;
  if (!Array.isArray(data) || !Array.isArray(data[0])) return null;

  const translated = data[0]
    .map((segment: unknown) =>
      Array.isArray(segment) && typeof segment[0] === 'string' ? segment[0] : ''
    )
    .join('')
    .trim();

  return translated || null;
}

/**
 * Traduce texto de español a inglés usando Google Translate.
 * Si existe GOOGLE_TRANSLATE_API_KEY usa la API oficial de Google Cloud;
 * de lo contrario usa el endpoint público gratuito de Google Translate.
 * Nunca lanza excepciones para no interrumpir el guardado de propiedades.
 */
export async function translateTextEsToEn(text: string): Promise<string | null> {
  const cleaned = text.trim();
  if (!cleaned) return null;

  try {
    const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY?.trim();
    if (apiKey) {
      const cloudResult = await translateWithCloudApi(cleaned, apiKey);
      if (cloudResult) return cloudResult;
    }

    return await translateWithGooglePublic(cleaned);
  } catch (error) {
    console.warn('[Translate] Error al traducir de ES a EN:', error);
    return null;
  }
}

export async function autoTranslatePropertyFields(input: {
  title: string;
  description: string;
  titleEn?: string | null;
  descriptionEn?: string | null;
}): Promise<{ titleEn: string | null; descriptionEn: string | null }> {
  const existingTitleEn = input.titleEn?.trim() || null;
  const existingDescriptionEn = input.descriptionEn?.trim() || null;

  const [translatedTitle, translatedDescription] = await Promise.all([
    existingTitleEn ? Promise.resolve(existingTitleEn) : translateTextEsToEn(input.title),
    existingDescriptionEn
      ? Promise.resolve(existingDescriptionEn)
      : translateTextEsToEn(input.description),
  ]);

  return {
    titleEn: translatedTitle,
    descriptionEn: translatedDescription,
  };
}
