'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import NavLinks, { categoryLinks } from '@/app/ui/inicio/nav-links';
import {
  Squares2X2Icon,
  ArrowRightOnRectangleIcon,
  ArrowLeftOnRectangleIcon,
  ShieldCheckIcon,
  HomeModernIcon,
  UserIcon,
  SunIcon,
  MoonIcon,
  ChevronDownIcon,
} from '@heroicons/react/24/outline';
import UserAvatar from '@/app/ui/inicio/UserAvatar';
import { logoutUser } from '@/app/lib/actions';
import { useCurrency } from '@/app/ui/currency-context';

interface SideNavProps {
  user?: {
    name?: string | null;
    email?: string | null;
    role?: string | null;
  } | null;
}

export default function SideNav({ user }: SideNavProps) {
  const isLoggedIn = !!user;
  const pathname = usePathname() || '/';
  const { locale } = useCurrency();
  const isEn = locale === 'en';
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);

  const matchedLink = categoryLinks.find(
    (link) => link.href === pathname || link.enHref === pathname
  );
  const activeCategory = matchedLink
    ? isEn
      ? matchedLink.enName
      : matchedLink.name
    : isEn
      ? 'All'
      : 'Todas';

  // Formato y estilos para el badge de rol
  const getRoleBadge = (role?: string | null) => {
    switch (role) {
      case 'admin':
        return {
          label: 'Admin',
          bg: 'bg-purple-100 text-purple-700 border-purple-200',
          icon: ShieldCheckIcon,
        };
      case 'host':
        return {
          label: isEn ? 'Host' : 'Anfitrión',
          bg: 'bg-teal-100 text-teal-700 border-teal-200',
          icon: HomeModernIcon,
        };
      default:
        return {
          label: isEn ? 'Guest' : 'Huésped',
          bg: 'bg-emerald-100 text-emerald-700 border-emerald-200',
          icon: UserIcon,
        };
    }
  };

  const roleInfo = getRoleBadge(user?.role);
  const RoleIcon = roleInfo.icon;

  return (
    <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border border-slate-100 dark:border-slate-600 rounded-2xl p-4 shadow-sm dark:shadow-slate-900/50 flex flex-col gap-4">
      {/* Sección Superior: Categorías */}
      <div>
        {/* Botón desplegable solo en móvil */}
        <button
          type="button"
          onClick={() => setIsCategoriesOpen((prev) => !prev)}
          aria-expanded={isCategoriesOpen}
          className="md:hidden w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200/80 dark:border-slate-600 text-left transition-colors hover:bg-slate-100/80 dark:hover:bg-slate-700"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Squares2X2Icon className="w-5 h-5 text-emerald-500 shrink-0" />
            <span className="text-sm font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
              {isEn ? 'Categories' : 'Categorías'}
            </span>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/40 border border-emerald-200/70 dark:border-emerald-700/50 px-2 py-0.5 rounded-full truncate">
              {activeCategory}
            </span>
          </div>
          <ChevronDownIcon
            className={`w-5 h-5 text-slate-500 dark:text-slate-300 shrink-0 transition-transform duration-200 ${
              isCategoriesOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {/* Encabezado fijo en escritorio */}
        <div className="hidden md:flex items-center gap-2 mb-3 pb-2 border-b border-slate-100 dark:border-slate-700">
          <Squares2X2Icon className="w-5 h-5 text-emerald-500" />
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
            {isEn ? 'Categories' : 'Categorías'}
          </h2>
        </div>

        {/* Lista de categorías: desplegable en móvil, siempre visible en escritorio */}
        <div
          className={`${
            isCategoriesOpen
              ? 'flex mt-2 pt-2 border-t border-slate-100 dark:border-slate-700'
              : 'hidden'
          } flex-col gap-1.5 md:flex md:mt-0 md:pt-0 md:border-0 md:gap-2`}
        >
          <NavLinks onSelect={() => setIsCategoriesOpen(false)} />
        </div>
      </div>

      {/* Sección Inferior: Usuario Activo y Modo Oscuro */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex flex-col gap-3">
        {/* Selector de Modo Oscuro */}
        <div className="flex items-center justify-between px-1">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            {isEn ? 'Theme' : 'Tema'}
          </span>
          <button
            onClick={() => {
              const isDark = document.documentElement.classList.toggle('dark');
              localStorage.setItem('theme', isDark ? 'dark' : 'light');
            }}
            className="flex items-center gap-1.5 p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            aria-label={isEn ? 'Toggle dark mode' : 'Alternar modo oscuro'}
            title={isEn ? 'Toggle dark mode' : 'Alternar modo oscuro'}
          >
            <SunIcon className="w-4 h-4 dark:hidden text-amber-500" />
            <MoonIcon className="w-4 h-4 hidden dark:inline text-indigo-400" />
          </button>
        </div>

        {isLoggedIn ? (
          <div className="bg-slate-50 dark:bg-slate-700/50 border border-slate-100/80 dark:border-slate-600 rounded-xl p-3 flex flex-col gap-2.5 transition-all">
            <div className="flex items-center gap-2.5">
              {/* Avatar con Iniciales */}
              <UserAvatar user={user} />

              {/* Datos de Usuario */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate" title={user?.name || 'Usuario'}>
                    {user?.name || 'Usuario'}
                  </p>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate" title={user?.email || ''}>
                  {user?.email || ''}
                </p>
              </div>
            </div>

            {/* Badge de Rol, Perfil y Botón de Salir */}
            <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/60 dark:border-slate-600 gap-1">
              <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${roleInfo.bg}`}>
                <RoleIcon className="w-3 h-3" />
                {roleInfo.label}
              </span>

              <div className="flex items-center gap-1">
                <Link
                  href="/perfil"
                  title={isEn ? 'My Profile' : 'Mi Perfil'}
                  className={`flex items-center gap-1 text-[11px] font-semibold transition-colors py-0.5 px-1.5 rounded-md ${
                    pathname.startsWith('/perfil')
                      ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                      : 'text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                  }`}
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Profile' : 'Perfil'}</span>
                </Link>

                <form action={logoutUser}>
                  <button
                    type="submit"
                    title={isEn ? 'Sign out' : 'Cerrar sesión'}
                    className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 transition-colors py-0.5 px-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/50"
                  >
                    <ArrowRightOnRectangleIcon className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Sign out' : 'Salir'}</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-slate-50 dark:bg-slate-700/50 border border-slate-100 dark:border-slate-600 rounded-xl p-3 text-center">
            <p className="text-xs text-slate-600 dark:text-slate-300 mb-2">
              {isEn ? 'Not signed in' : 'No has iniciado sesión'}
            </p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-1.5 w-full py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg shadow-sm transition-colors"
            >
              <ArrowLeftOnRectangleIcon className="w-3.5 h-3.5" />
              <span>{isEn ? 'Sign in' : 'Iniciar sesión'}</span>
            </Link>
          </div>
        )}

        {/* Footer info */}
        <div className="hidden md:block mt-1 text-[10px] text-slate-400 text-center">
          <p className="dark:text-slate-400">© 2026 EcoBooking CO.</p>
        </div>
      </div>
    </div>
  );
}

