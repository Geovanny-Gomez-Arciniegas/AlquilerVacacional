'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  SparklesIcon, 
  UserCircleIcon,
  GlobeAmericasIcon,
  ArrowRightOnRectangleIcon,
  ChatBubbleLeftRightIcon
} from '@heroicons/react/24/outline';
import clsx from 'clsx';
import { logoutUser } from '@/app/lib/actions';
import { useCurrency } from '@/app/ui/currency-context';
import { SupportedCurrency } from '@/app/lib/currency';
import { getAlternateRoute, hasLocalizedRoutePair } from '@/app/lib/i18n';

interface HeaderProps {
  user?: {
    name?: string | null;
    email?: string | null;
    role?: string | null;
  } | null;
}

export default function Header({ user }: HeaderProps) {
  const pathname = usePathname() || '/';
  const { locale, setLocale, currency, setCurrency } = useCurrency();
  const isEn = locale === 'en';
  const isPairedRoute = hasLocalizedRoutePair(pathname);
  const esHref = getAlternateRoute(pathname, 'es');
  const enHref = getAlternateRoute(pathname, 'en');


  const isLoggedIn = !!user;
  const isHost = user?.role === 'host' || user?.role === 'admin';
  const [unreadCount, setUnreadCount] = useState(0);

  const loadUnreadCount = useCallback(async () => {
    if (!isLoggedIn) {
      return;
    }
    try {
      const res = await fetch('/api/messages/unread', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setUnreadCount(Number(data.unreadCount) || 0);
      }
    } catch {
      // Silencioso para no interrumpir navegación
    }
  }, [isLoggedIn]);

  useEffect(() => {
    if (!isLoggedIn) {
      return;
    }

    const timer = setTimeout(() => {
      void loadUnreadCount();
    }, 0);

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadUnreadCount();
      }
    }, 15000);

    const handleUpdated = () => {
      void loadUnreadCount();
    };
    window.addEventListener('ecobooking:messages-updated', handleUpdated);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener('ecobooking:messages-updated', handleUpdated);
    };
  }, [isLoggedIn, pathname, loadUnreadCount]);

  const displayedUnreadCount = isLoggedIn ? unreadCount : 0;

  const handleHostClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (isLoggedIn && !isHost) {
      e.preventDefault();
      alert(
        isEn
          ? '⚠️ You are not registered as a host. Host Mode requires a Host account.'
          : '⚠️ No eres un anfitrión. El Modo Anfitrión requiere una cuenta con rol de Anfitrión.'
      );
    }
  };

  return (
    <nav className="sticky top-0 z-50 w-full bg-white/85 backdrop-blur-md border-b border-slate-100 shadow-sm transition-all duration-300">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap justify-between items-center gap-y-2 gap-x-3 py-2.5 sm:py-0 sm:min-h-16">
          {/* Logo y Nombre */}
          <Link href={isEn ? '/en' : '/'} className="flex items-center gap-1.5 sm:gap-2 group shrink-0">
            <Image
              src="/logo-horizontal.svg"
              alt="EcoBooking Logo"
              width={180}
              height={40}
              priority
              className="h-7 sm:h-9 md:h-10 w-auto max-w-[140px] sm:max-w-none"
            />
          </Link>

          {/* Buscador / Ubicación Estilizado */}
          <div className="hidden xl:flex items-center gap-2 px-4 py-2 bg-slate-50 border border-slate-100 rounded-full text-slate-600 text-xs font-medium hover:bg-slate-100/70 transition-all cursor-pointer">
            <GlobeAmericasIcon className="w-4 h-4 text-emerald-500 animate-spin-slow" />
            <span>
              {isEn
                ? 'Exploring stays in Santa Marta, Colombia'
                : 'Explorando alojamientos en Santa Marta, CO'}
            </span>
          </div>

          {/* Menú de Acceso / Dashboard / Mis Reservas / Login / Salir */}
          <div className="flex flex-wrap items-center justify-start sm:justify-end gap-1.5 sm:gap-2 lg:gap-2.5 w-full sm:w-auto">
            {/* Selector de Idioma (ES | EN) */}
            <div
              className="inline-flex items-center rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-[11px] font-extrabold shrink-0"
              aria-label={isEn ? 'Language' : 'Idioma'}
            >
              {isPairedRoute ? (
                <>
                  <Link
                    href={esHref}
                    onClick={() => setLocale('es')}
                    className={clsx(
                      'px-2 py-1 rounded-full transition-all',
                      !isEn
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    )}
                  >
                    ES
                  </Link>
                  <Link
                    href={enHref}
                    onClick={() => setLocale('en')}
                    className={clsx(
                      'px-2 py-1 rounded-full transition-all',
                      isEn
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    )}
                  >
                    EN
                  </Link>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setLocale('es')}
                    className={clsx(
                      'px-2 py-1 rounded-full transition-all cursor-pointer',
                      !isEn
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    )}
                  >
                    ES
                  </button>
                  <button
                    type="button"
                    onClick={() => setLocale('en')}
                    className={clsx(
                      'px-2 py-1 rounded-full transition-all cursor-pointer',
                      isEn
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    )}
                  >
                    EN
                  </button>
                </>
              )}
            </div>

            {/* Selector de Moneda (COP | USD | EUR) */}
            <select
              aria-label={isEn ? 'Currency' : 'Moneda'}
              value={currency}
              onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
              className="px-2.5 py-1.5 rounded-full border border-slate-200 bg-white text-[11px] font-extrabold text-slate-700 hover:border-slate-300 focus:outline-none cursor-pointer shrink-0"
            >
              <option value="COP">🇨🇴 COP</option>
              <option value="USD">🇺🇸 USD</option>
              <option value="EUR">🇪🇺 EUR</option>
            </select>

            {!isLoggedIn ? (
              <Link
                href="/login"
                className={clsx(
                  "flex items-center gap-1 px-2.5 lg:px-3.5 py-1.5 lg:py-2 text-xs lg:text-sm font-semibold rounded-full border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 shadow-sm hover:border-slate-300 transition-all whitespace-nowrap",
                  {
                    "bg-slate-900 border-slate-900 text-white font-bold": pathname === '/login'
                  }
                )}
              >
                <UserCircleIcon className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-emerald-600" />
                <span>{isEn ? 'Sign in' : 'Ingresar'}</span>
              </Link>
            ) : (
              <form action={async () => { await logoutUser(); }}>
                <button
                  type="submit"
                  className="flex items-center gap-1 px-2.5 lg:px-3.5 py-1.5 lg:py-2 text-xs lg:text-sm font-semibold rounded-full border border-rose-200 text-rose-700 bg-rose-50/50 hover:bg-rose-100/60 shadow-sm transition-all whitespace-nowrap"
                >
                  <ArrowRightOnRectangleIcon className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-rose-600" />
                  <span className="hidden md:inline">{isEn ? 'Sign out' : 'Salir'}</span>
                </button>
              </form>
            )}

            {isLoggedIn && (
              <Link
                href="/perfil"
                className={clsx(
                  "flex items-center gap-1 px-2.5 lg:px-3.5 py-1.5 lg:py-2 text-xs lg:text-sm font-semibold rounded-full border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm hover:border-slate-300 transition-all whitespace-nowrap",
                  {
                    "bg-emerald-50 dark:bg-emerald-950/70 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 font-bold": pathname.startsWith('/perfil')
                  }
                )}
              >
                <UserCircleIcon className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{isEn ? 'Profile' : 'Mi Perfil'}</span>
              </Link>
            )}

            {isLoggedIn && (
              <Link
                href="/mensajes"
                className={clsx(
                  "relative flex items-center gap-1.5 px-2.5 lg:px-3.5 py-1.5 lg:py-2 text-xs lg:text-sm font-semibold rounded-full border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 shadow-sm hover:border-slate-300 transition-all whitespace-nowrap",
                  {
                    "bg-emerald-50 border-emerald-300 text-emerald-800 font-bold": pathname.startsWith('/mensajes')
                  }
                )}
              >
                <ChatBubbleLeftRightIcon className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-emerald-600 shrink-0" />
                <span>{isEn ? 'Messages' : 'Mensajes'}</span>
                {displayedUnreadCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shadow-sm">
                    {displayedUnreadCount > 99 ? '99+' : displayedUnreadCount}
                  </span>
                )}
              </Link>
            )}

            <Link
              href="/mis-reservas"
              className={clsx(
                "flex items-center gap-1 px-2.5 lg:px-3.5 py-1.5 lg:py-2 text-xs lg:text-sm font-semibold rounded-full border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 shadow-sm hover:border-slate-300 transition-all whitespace-nowrap",
                {
                  "bg-emerald-50 border-emerald-300 text-emerald-800 font-bold": pathname === '/mis-reservas'
                }
              )}
            >
              <span>
                {isEn ? (
                  'Bookings'
                ) : (
                  <>
                    <span className="hidden md:inline">Mis </span>Reservas
                  </>
                )}
              </span>
            </Link>

            <Link
              href="/host"
              onClick={handleHostClick}
              className={clsx(
                "flex items-center gap-1 px-2.5 lg:px-3.5 py-1.5 lg:py-2 text-xs lg:text-sm font-bold rounded-full border border-emerald-200 text-emerald-700 bg-emerald-50/50 hover:bg-emerald-100/60 shadow-sm transition-all whitespace-nowrap",
                {
                  "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700": pathname === '/host'
                }
              )}
            >
              <span>
                🔑{' '}
                {isEn ? (
                  'Host Mode'
                ) : (
                  <>
                    <span className="hidden md:inline">Modo </span>Anfitrión
                  </>
                )}
              </span>
            </Link>

            {user?.role === 'admin' && (
              <Link
                href="/admin"
                className={clsx(
                  "flex items-center gap-1 px-2.5 lg:px-3.5 py-1.5 lg:py-2 text-xs lg:text-sm font-bold rounded-full border border-rose-200 text-rose-700 bg-rose-50/50 hover:bg-rose-100/60 shadow-sm transition-all whitespace-nowrap",
                  {
                    "bg-rose-600 text-white border-rose-600 hover:bg-rose-700": pathname === '/admin'
                  }
                )}
              >
                <span>
                  🛡️{' '}
                  {isEn ? (
                    <>
                      Admin<span className="hidden md:inline"> Panel</span>
                    </>
                  ) : (
                    <>
                      <span className="hidden md:inline">Panel </span>Admin
                    </>
                  )}
                </span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
