export type SupportedCurrency = 'COP' | 'USD' | 'EUR';

export interface ExchangeRates {
  base: 'COP';
  rates: Record<SupportedCurrency, number>;
  source: 'live' | 'fallback';
  updatedAt: string;
}

// Tasas de respaldo en caso de indisponibilidad temporal del proveedor externo
export const FALLBACK_RATES: ExchangeRates = {
  base: 'COP',
  rates: {
    COP: 1,
    USD: 1 / 4200,
    EUR: 1 / 4550,
  },
  source: 'fallback',
  updatedAt: new Date(0).toISOString(),
};

/**
 * Consulta la tasa de cambio automática COP -> USD / EUR con caché de 6 horas.
 * Si el servicio externo falla o tarda más de 3.5s, devuelve tasas de respaldo seguras.
 */
export async function fetchLiveExchangeRates(): Promise<ExchangeRates> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch('https://open.er-api.com/v6/latest/COP', {
      signal: controller.signal,
      next: { revalidate: 21600 }, // 6 horas
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      result?: string;
      time_last_update_utc?: string;
      rates?: Record<string, number>;
    };

    const usd = Number(data?.rates?.USD);
    const eur = Number(data?.rates?.EUR);

    if (!Number.isFinite(usd) || usd <= 0 || !Number.isFinite(eur) || eur <= 0) {
      throw new Error('Tasas inválidas recibidas');
    }

    return {
      base: 'COP',
      rates: {
        COP: 1,
        USD: usd,
        EUR: eur,
      },
      source: 'live',
      updatedAt: data.time_last_update_utc || new Date().toISOString(),
    };
  } catch (err) {
    console.warn('No se pudo obtener la tasa automática, usando respaldo:', err);
    return {
      ...FALLBACK_RATES,
      updatedAt: new Date().toISOString(),
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export function convertFromCop(
  copAmount: number,
  currency: SupportedCurrency,
  rates: Record<SupportedCurrency, number>
): number {
  const safeAmount = Number(copAmount) || 0;
  if (currency === 'COP') return safeAmount;
  const rate = rates[currency] || FALLBACK_RATES.rates[currency];
  return safeAmount * rate;
}

export function formatMoneyFromCop(
  copAmount: number,
  currency: SupportedCurrency,
  rates: Record<SupportedCurrency, number>,
  locale: 'es' | 'en' = 'es'
): string {
  const converted = convertFromCop(copAmount, currency, rates);

  if (currency === 'COP') {
    return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Math.round(converted));
  }

  return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'es-CO', {
    style: 'currency',
    currency,
    minimumFractionDigits: converted < 10 ? 2 : 0,
    maximumFractionDigits: converted < 10 ? 2 : 0,
  }).format(converted);
}
