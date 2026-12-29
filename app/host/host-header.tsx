'use client';

import Link from 'next/link';
import { useCurrency } from '@/app/ui/currency-context';

export default function HostHeader() {
  const { locale, setLocale } = useCurrency();
  const isEn = locale === 'en';

  return (
    <header className="sticky top-0 z-40 w-full bg-slate-900 border-b border-slate-800 text-white shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 gap-3">
          {/* Logo del Anfitrión */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="bg-gradient-to-tr from-emerald-400 to-teal-500 p-2 rounded-xl text-slate-950 shadow-sm shadow-emerald-500/20 font-black shrink-0">
              🔑
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-bold tracking-tight text-white leading-none truncate">
                EcoBooking
              </span>
              <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider mt-0.5 truncate">
                {isEn ? 'Host Dashboard' : 'Panel de Anfitrión'}
              </span>
            </div>
          </div>

          {/* Acciones del Header */}
          <div className="flex items-center gap-2.5 sm:gap-3.5">
            {/* Selector de Idioma ES / EN */}
            <div
              className="flex items-center bg-slate-800 border border-slate-700 rounded-full p-0.5 text-[11px] font-bold"
              aria-label={isEn ? 'Language switcher' : 'Cambiar idioma'}
            >
              <button
                type="button"
                onClick={() => setLocale('es')}
                className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                  !isEn
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                ES
              </button>
              <button
                type="button"
                onClick={() => setLocale('en')}
                className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                  isEn
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <span className="hidden md:inline-flex items-center gap-2 text-xs font-semibold px-3 py-1 bg-slate-800 text-slate-300 rounded-full border border-slate-700">
              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping" />
              {isEn ? 'Host Mode Active' : 'Modo Anfitrión Activo'}
            </span>

            <Link
              href="/perfil"
              className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-extrabold tracking-wide uppercase rounded-xl border border-emerald-700/70 bg-emerald-950/60 text-emerald-300 hover:text-white hover:bg-emerald-700 transition-all cursor-pointer whitespace-nowrap"
            >
              {isEn ? 'My Profile' : 'Mi Perfil'}
            </Link>

            <Link
              href={isEn ? '/en' : '/'}
              className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-extrabold tracking-wide uppercase rounded-xl border border-slate-700 text-slate-200 hover:text-white hover:bg-slate-800 hover:border-slate-600 transition-all cursor-pointer whitespace-nowrap"
            >
              {isEn ? '← Back to Site' : '← Volver al Sitio'}
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
