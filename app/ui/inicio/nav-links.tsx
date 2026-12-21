'use client';

import {
  HomeIcon,
  BuildingStorefrontIcon,
  BuildingOfficeIcon,
  BuildingLibraryIcon,
  InboxIcon,
  Squares2X2Icon,
} from '@heroicons/react/24/outline';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import { getLocaleFromPathname } from '@/app/lib/i18n';

export const categoryLinks = [
  { name: 'Ver Todos', enName: 'All Stays', href: '/', enHref: '/en', icon: Squares2X2Icon },
  { name: 'Cabañas', enName: 'Cabins', href: '/Cabanas', enHref: '/en/cabins', icon: BuildingStorefrontIcon },
  { name: 'Casas', enName: 'Houses', href: '/Casas', enHref: '/en/houses', icon: HomeIcon },
  { name: 'Apartamentos', enName: 'Apartments', href: '/Apartamentos', enHref: '/en/apartments', icon: BuildingOfficeIcon },
  { name: 'Fincas', enName: 'Country Estates', href: '/Fincas', enHref: '/en/fincas', icon: BuildingLibraryIcon },
  { name: 'Habitaciones', enName: 'Private Rooms', href: '/Habitaciones', enHref: '/en/rooms', icon: InboxIcon },
];

interface NavLinksProps {
  onSelect?: () => void;
}

export default function NavLinks({ onSelect }: NavLinksProps) {
  const pathname = usePathname() || '/';
  const locale = getLocaleFromPathname(pathname);
  const isEn = locale === 'en';

  return (
    <>
      {categoryLinks.map((link) => {
        const LinkIcon = link.icon;
        const targetHref = isEn ? link.enHref : link.href;
        const label = isEn ? link.enName : link.name;
        const isActive = pathname === link.href || pathname === link.enHref;

        return (
          <Link
            key={link.name}
            href={targetHref}
            onClick={onSelect}
            className={clsx(
              "flex items-center gap-3 px-4 py-3 text-sm font-semibold rounded-xl transition-all duration-200 ease-in-out whitespace-nowrap",
              {
                "text-emerald-700 bg-emerald-50 dark:bg-emerald-900/30 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-700/50 shadow-sm shadow-emerald-50/50 scale-[1.02]": isActive,
                "text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-700/60 border border-transparent": !isActive,
              }
            )}
          >
            <LinkIcon className={clsx("w-5 h-5 shrink-0 transition-colors", {
              "text-emerald-600 dark:text-emerald-400": isActive,
              "text-slate-400 group-hover:text-emerald-500": !isActive
            })} />
            <span>{label}</span>
          </Link>
        );
      })}
    </>
  );
}
