'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { SparklesIcon, XMarkIcon, ExclamationTriangleIcon, CheckCircleIcon } from '@heroicons/react/24/outline';
import { getLocaleFromPathname } from '@/app/lib/i18n';

function WelcomeBannerContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname() || '/';
  const [savedLocale] = useState<'es' | 'en'>(() => {
    if (typeof window !== 'undefined') {
      try {
        const s = localStorage.getItem('ecobooking_locale');
        if (s === 'en' || s === 'es') return s;
      } catch {
        // ignore
      }
    }
    return 'es';
  });
  const isEn = getLocaleFromPathname(pathname) === 'en' || savedLocale === 'en';

  const isWelcome = searchParams.get('welcome') === '1';
  const isRegistered = searchParams.get('registered') === '1';
  const isUnauthorizedHost = searchParams.get('error') === 'UnauthorizedHost';

  const queryString = searchParams.toString();
  const type: 'welcome' | 'registered' | 'unauthorized' | null = isWelcome
    ? 'welcome'
    : isRegistered
      ? 'registered'
      : isUnauthorizedHost
        ? 'unauthorized'
        : null;

  const [dismissedQuery, setDismissedQuery] = useState<string | null>(null);
  const visible = Boolean(type) && dismissedQuery !== queryString;

  const handleDismiss = useCallback(() => {
    setDismissedQuery(queryString);
    const params = new URLSearchParams(queryString);
    params.delete('welcome');
    params.delete('registered');
    params.delete('error');
    const nextQuery = params.toString();
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname);
  }, [queryString, pathname, router]);

  useEffect(() => {
    if (!visible) return;

    const timer = setTimeout(() => {
      handleDismiss();
    }, 4000);

    return () => clearTimeout(timer);
  }, [visible, handleDismiss]);

  if (!visible || !type) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 animate-in slide-in-from-top duration-300">
      {type === 'welcome' && (
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white p-4 rounded-2xl shadow-lg flex items-center justify-between gap-3 border border-emerald-500/30">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-xl backdrop-blur-md shrink-0">
              <SparklesIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-emerald-200">
                {isEn ? 'Signed in successfully!' : '¡Inicio de sesión exitoso!'}
              </p>
              <p className="text-sm font-bold">
                {isEn ? 'Welcome back to EcoBooking Santa Marta!' : '¡Bienvenido de nuevo a EcoBooking Santa Marta!'}
              </p>
            </div>
          </div>
          <button onClick={handleDismiss} className="p-1 rounded-lg hover:bg-white/20 text-white/80 hover:text-white transition-colors">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>
      )}

      {type === 'registered' && (
        <div className="bg-emerald-50 dark:bg-emerald-950/90 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 p-4 rounded-2xl shadow-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CheckCircleIcon className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                {isEn ? 'Registration Successful!' : '¡Registro Exitoso!'}
              </p>
              <p className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                {isEn
                  ? 'Your account has been created. You can now sign in.'
                  : 'Tu cuenta se ha creado correctamente. Ya puedes iniciar sesión.'}
              </p>
            </div>
          </div>
          <button onClick={handleDismiss} className="p-1 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300 transition-colors">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>
      )}

      {type === 'unauthorized' && (
        <div className="bg-amber-50 dark:bg-amber-950/90 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-100 p-4 rounded-2xl shadow-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ExclamationTriangleIcon className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                {isEn ? 'Restricted Access' : 'Acceso Restringido'}
              </p>
              <p className="text-sm font-bold text-amber-950 dark:text-amber-100">
                {isEn ? (
                  <>
                    Host Mode (`/host`) requires an account registered as a <strong>Host</strong>.
                  </>
                ) : (
                  <>
                    El Modo Anfitrión (`/host`) requiere una cuenta registrada como <strong>Anfitrión</strong>.
                  </>
                )}
              </p>
            </div>
          </div>
          <button onClick={handleDismiss} className="p-1 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900 text-amber-700 dark:text-amber-300 transition-colors">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function WelcomeBanner() {
  return (
    <Suspense fallback={null}>
      <WelcomeBannerContent />
    </Suspense>
  );
}
