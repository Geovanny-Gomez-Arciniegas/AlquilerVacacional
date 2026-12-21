'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { usePathname } from 'next/navigation';
import {
  ExchangeRates,
  FALLBACK_RATES,
  SupportedCurrency,
  formatMoneyFromCop,
} from '@/app/lib/currency';
import { getLocaleFromPathname, Locale } from '@/app/lib/i18n';

interface CurrencyContextValue {
  currency: SupportedCurrency;
  setCurrency: (next: SupportedCurrency) => void;
  rates: Record<SupportedCurrency, number>;
  rateSource: 'live' | 'fallback';
  locale: Locale;
  formatPrice: (copAmount: number) => string;
  formatReference: (copAmount: number) => string | null;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

const STORAGE_KEY = 'ecobooking_currency';

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const locale = getLocaleFromPathname(pathname);

  const [currency, setCurrencyState] = useState<SupportedCurrency>(
    locale === 'en' ? 'USD' : 'COP'
  );
  const [hasExplicitSelection, setHasExplicitSelection] = useState(false);
  const [exchangeData, setExchangeData] = useState<ExchangeRates>(FALLBACK_RATES);

  // Sincronizar <html lang="..."> con la ruta activa (es / en)
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  // Leer preferencia guardada una sola vez o ajustar moneda por defecto según idioma
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as SupportedCurrency | null;
      if (saved === 'COP' || saved === 'USD' || saved === 'EUR') {
        setCurrencyState(saved);
        setHasExplicitSelection(true);
        return;
      }
    } catch {
      // Ignorar si localStorage no está disponible
    }
    if (!hasExplicitSelection) {
      setCurrencyState(locale === 'en' ? 'USD' : 'COP');
    }
  }, [locale, hasExplicitSelection]);

  // Obtener tasa automática en segundo plano
  useEffect(() => {
    let active = true;
    fetch('/api/currency')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ExchangeRates | null) => {
        if (active && data?.rates?.USD && data?.rates?.EUR) {
          setExchangeData(data);
        }
      })
      .catch(() => {
        // Mantener tasas de respaldo silenciosamente
      });

    return () => {
      active = false;
    };
  }, []);

  const setCurrency = useCallback((next: SupportedCurrency) => {
    setCurrencyState(next);
    setHasExplicitSelection(true);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignorar error de almacenamiento
    }
  }, []);

  const formatPrice = useCallback(
    (copAmount: number) =>
      formatMoneyFromCop(copAmount, currency, exchangeData.rates, locale),
    [currency, exchangeData.rates, locale]
  );

  const formatReference = useCallback(
    (copAmount: number): string | null => {
      if (currency !== 'COP') {
        return `${formatMoneyFromCop(copAmount, 'COP', exchangeData.rates, locale)} COP`;
      }
      if (locale === 'en') {
        return `~${formatMoneyFromCop(copAmount, 'USD', exchangeData.rates, 'en')} USD`;
      }
      return null;
    },
    [currency, exchangeData.rates, locale]
  );

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency,
      setCurrency,
      rates: exchangeData.rates,
      rateSource: exchangeData.source,
      locale,
      formatPrice,
      formatReference,
    }),
    [currency, setCurrency, exchangeData.rates, exchangeData.source, locale, formatPrice, formatReference]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    return {
      currency: 'COP',
      setCurrency: () => {},
      rates: FALLBACK_RATES.rates,
      rateSource: 'fallback',
      locale: 'es',
      formatPrice: (copAmount: number) =>
        formatMoneyFromCop(copAmount, 'COP', FALLBACK_RATES.rates, 'es'),
      formatReference: () => null,
    };
  }
  return ctx;
}
