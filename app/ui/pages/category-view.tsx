import { Suspense } from 'react';
import {
  fetchFilteredProperties,
  fetchPropertiesPagination,
  ITEMS_PER_PAGE,
} from '@/app/lib/data';
import SearchFilters from '@/app/ui/search-filters';
import PropertyResultsView from '@/app/ui/inicio/property-results-view';
import { PropertyFilters } from '@/app/lib/definitions';
import { auth } from '@/auth';
import { Locale } from '@/app/lib/i18n';
import type { HomeSearchParams } from './home-view';

async function CategoryPageContent({
  categoryQuery,
  title,
  subtitle,
  filters,
  currentPage,
}: {
  categoryQuery: string;
  title: string;
  subtitle: string;
  filters: PropertyFilters;
  currentPage: number;
}) {
  const session = await auth();
  const isLoggedIn = !!session?.user;
  const categoryFilters = { ...filters, category: categoryQuery };
  const [properties, pagination] = await Promise.all([
    fetchFilteredProperties(categoryFilters, currentPage),
    fetchPropertiesPagination(categoryFilters),
  ]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
        <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">{title}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>
      </div>

      <SearchFilters />

      <PropertyResultsView
        properties={properties}
        isLoggedIn={isLoggedIn}
        totalCount={pagination.totalCount}
        currentPage={currentPage}
        totalPages={pagination.totalPages}
        pageSize={ITEMS_PER_PAGE}
      />
    </div>
  );
}

export default async function CategoryView({
  categoryQuery,
  titleEs,
  titleEn,
  subtitleEs,
  subtitleEn,
  searchParams,
  locale,
}: {
  categoryQuery: string;
  titleEs: string;
  titleEn: string;
  subtitleEs: string;
  subtitleEn: string;
  searchParams?: Promise<HomeSearchParams>;
  locale: Locale;
}) {
  const resolvedSearchParams = (await searchParams) || {};
  const currentPage = Math.max(1, Number(resolvedSearchParams.page) || 1);
  const isEn = locale === 'en';

  const filters: PropertyFilters = {
    query: resolvedSearchParams.query || '',
    minPrice: resolvedSearchParams.minPrice ? Number(resolvedSearchParams.minPrice) : undefined,
    maxPrice: resolvedSearchParams.maxPrice ? Number(resolvedSearchParams.maxPrice) : undefined,
    guests: resolvedSearchParams.guests ? Number(resolvedSearchParams.guests) : undefined,
    bedrooms: resolvedSearchParams.bedrooms ? Number(resolvedSearchParams.bedrooms) : undefined,
    bathrooms: resolvedSearchParams.bathrooms ? Number(resolvedSearchParams.bathrooms) : undefined,
    amenities: resolvedSearchParams.amenities ? resolvedSearchParams.amenities.split(',') : undefined,
    startDate: resolvedSearchParams.startDate || '',
    endDate: resolvedSearchParams.endDate || '',
  };

  const keyString = `${locale}-${categoryQuery}-${JSON.stringify(resolvedSearchParams)}`;

  return (
    <Suspense
      key={keyString}
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="h-16 bg-slate-200 rounded-2xl w-1/3" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-slate-200 rounded-3xl aspect-[4/3] w-full" />
            ))}
          </div>
        </div>
      }
    >
      <CategoryPageContent
        categoryQuery={categoryQuery}
        title={isEn ? titleEn : titleEs}
        subtitle={isEn ? subtitleEn : subtitleEs}
        filters={filters}
        currentPage={currentPage}
      />
    </Suspense>
  );
}
