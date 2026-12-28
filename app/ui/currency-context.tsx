'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { usePathname } from 'next/navigation';
import {
  ExchangeRates,
  FALLBACK_RATES,
  SupportedCurrency,
  formatMoneyFromCop,
} from '@/app/lib/currency';
import {
  getLocaleFromPathname,
  hasLocalizedRoutePair,
  Locale,
} from '@/app/lib/i18n';

interface CurrencyContextValue {
  currency: SupportedCurrency;
  setCurrency: (next: SupportedCurrency) => void;
  rates: Record<SupportedCurrency, number>;
  rateSource: 'live' | 'fallback';
  locale: Locale;
  setLocale: (next: Locale) => void;
  formatPrice: (copAmount: number) => string;
  formatReference: (copAmount: number) => string | null;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

const STORAGE_KEY = 'ecobooking_currency';
const LOCALE_STORAGE_KEY = 'ecobooking_locale';

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const isPairedRoute = hasLocalizedRoutePair(pathname);
  const routeLocale = getLocaleFromPathname(pathname);

  const [savedLocale, setSavedLocale] = useState<Locale>(routeLocale);
  const [explicitCurrency, setExplicitCurrency] = useState<SupportedCurrency | null>(null);
  const [exchangeData, setExchangeData] = useState<ExchangeRates>(FALLBACK_RATES);

  // Hidratar preferencias guardadas en cliente sin romper hidratación SSR
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const storedLocale = localStorage.getItem(LOCALE_STORAGE_KEY);
        if (storedLocale === 'en' || storedLocale === 'es') {
          setSavedLocale(storedLocale);
        }
        const storedCurrency = localStorage.getItem(STORAGE_KEY) as SupportedCurrency | null;
        if (storedCurrency === 'COP' || storedCurrency === 'USD' || storedCurrency === 'EUR') {
          setExplicitCurrency(storedCurrency);
        }
      } catch {
        // Ignorar si localStorage no está disponible
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const locale: Locale = isPairedRoute ? routeLocale : savedLocale;
  const currency: SupportedCurrency = explicitCurrency ?? (locale === 'en' ? 'USD' : 'COP');

  const setLocale = useCallback((next: Locale) => {
    setSavedLocale(next);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignorar error de almacenamiento
    }
  }, []);

  // Persistir automáticamente el idioma cuando el usuario navega a una ruta bilingüe (/ o /en)
  useEffect(() => {
    if (!isPairedRoute) return;
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, routeLocale);
    } catch {
      // Ignorar error de almacenamiento
    }
    if (savedLocale !== routeLocale) {
      const timer = setTimeout(() => setSavedLocale(routeLocale), 0);
      return () => clearTimeout(timer);
    }
  }, [isPairedRoute, routeLocale, savedLocale]);

  // Sincronizar <html lang="..."> con el idioma activo (es / en)
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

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
    setExplicitCurrency(next);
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
      setLocale,
      formatPrice,
      formatReference,
    }),
    [currency, setCurrency, exchangeData.rates, exchangeData.source, locale, setLocale, formatPrice, formatReference]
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
      setLocale: () => {},
      formatPrice: (copAmount: number) =>
        formatMoneyFromCop(copAmount, 'COP', FALLBACK_RATES.rates, 'es'),
      formatReference: () => null,
    };
  }
  return ctx;
}
