'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { useCurrency } from '@/app/ui/currency-context';

interface PaginationProps {
  totalPages: number;
  currentPage: number;
}

function generatePagination(currentPage: number, totalPages: number): Array<number | '...'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  if (currentPage <= 3) {
    return [1, 2, 3, 4, '...', totalPages - 1, totalPages];
  }

  if (currentPage >= totalPages - 2) {
    return [1, 2, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }

  return [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
}

export default function Pagination({ totalPages, currentPage }: PaginationProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { locale } = useCurrency();
  const isEn = locale === 'en';

  if (totalPages <= 1) return null;

  const createPageURL = (pageNumber: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (pageNumber <= 1) {
      params.delete('page');
    } else {
      params.set('page', pageNumber.toString());
    }
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };

  const pages = generatePagination(currentPage, totalPages);
  const hasPrev = currentPage > 1;
  const hasNext = currentPage < totalPages;

  return (
    <nav
      aria-label={isEn ? 'Pagination' : 'Paginación'}
      className="flex flex-wrap items-center justify-center gap-1.5 pt-4"
    >
      {hasPrev ? (
        <Link
          href={createPageURL(currentPage - 1)}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          aria-label={isEn ? 'Previous page' : 'Página anterior'}
        >
          <ChevronLeftIcon className="w-4 h-4" />
          <span className="hidden sm:inline">{isEn ? 'Previous' : 'Anterior'}</span>
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-300 dark:text-slate-600 cursor-not-allowed"
        >
          <ChevronLeftIcon className="w-4 h-4" />
          <span className="hidden sm:inline">{isEn ? 'Previous' : 'Anterior'}</span>
        </span>
      )}

      <div className="flex items-center gap-1">
        {pages.map((page, index) => {
          if (page === '...') {
            return (
              <span
                key={`ellipsis-${index}`}
                className="px-2.5 py-2 text-xs font-semibold text-slate-400"
              >
                ...
              </span>
            );
          }

          const isActive = page === currentPage;
          return (
            <Link
              key={page}
              href={createPageURL(page)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-w-[36px] h-9 px-2.5 inline-flex items-center justify-center rounded-xl text-xs font-bold transition-colors ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              {page}
            </Link>
          );
        })}
      </div>

      {hasNext ? (
        <Link
          href={createPageURL(currentPage + 1)}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          aria-label={isEn ? 'Next page' : 'Página siguiente'}
        >
          <span className="hidden sm:inline">{isEn ? 'Next' : 'Siguiente'}</span>
          <ChevronRightIcon className="w-4 h-4" />
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-300 dark:text-slate-600 cursor-not-allowed"
        >
          <span className="hidden sm:inline">{isEn ? 'Next' : 'Siguiente'}</span>
          <ChevronRightIcon className="w-4 h-4" />
        </span>
      )}
    </nav>
  );
}
