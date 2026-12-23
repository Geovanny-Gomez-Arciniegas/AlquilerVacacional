import { Suspense } from 'react';
import {
  fetchFilteredProperties,
  fetchPropertiesPagination,
  ITEMS_PER_PAGE,
} from '@/app/lib/data';
import SearchFilters from '@/app/ui/search-filters';
import PropertyResultsView from '@/app/ui/inicio/property-results-view';
import { PropertyFilters } from '@/app/lib/definitions';
import { SparklesIcon } from '@heroicons/react/24/outline';
import { auth } from '@/auth';
import { Locale } from '@/app/lib/i18n';

async function HomePageContent({
  filters,
  currentPage,
  locale,
}: {
  filters: PropertyFilters;
  currentPage: number;
  locale: Locale;
}) {
  const session = await auth();
  const isLoggedIn = !!session?.user;
  const isEn = locale === 'en';

  let properties: any[] = [];
  let totalCount = 0;
  let totalPages = 1;
  let hasError = false;

  try {
    const [fetchedProperties, pagination] = await Promise.all([
      fetchFilteredProperties(filters, currentPage),
      fetchPropertiesPagination(filters),
    ]);
    properties = fetchedProperties;
    totalCount = pagination.totalCount;
    totalPages = pagination.totalPages;
  } catch {
    hasError = true;
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Banner de Bienvenida */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 rounded-3xl px-6 py-7 sm:px-8 sm:py-8 lg:px-10 lg:py-9 text-white relative overflow-hidden shadow-md">
        <div className="relative z-10 w-full flex flex-col gap-3 sm:gap-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-emerald-400">
            <SparklesIcon className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Ideal Destination' : 'Destino Ideal'}</span>
          </div>
          <h1 className="w-full text-2xl sm:text-3xl lg:text-[28px] xl:text-3xl font-extrabold tracking-tight leading-snug">
            {isEn
              ? 'Discover unique vacation rentals in Santa Marta & Colombia.'
              : 'Descubre alojamientos únicos para tu próxima escapada.'}
          </h1>
          <p className="w-full text-sm sm:text-[15px] lg:text-base text-slate-200/90 leading-relaxed font-light">
            {isEn
              ? 'Book beachfront apartments, eco cabins near Tayrona, and charming vacation homes with direct local rates.'
              : 'Encuentra cabañas rústicas, apartamentos modernos y habitaciones acogedoras en los mejores destinos.'}
          </p>
        </div>
      </div>

      {/* Componente de Búsqueda y Filtros Avanzados */}
      <SearchFilters />

      {/* Resultados de la Búsqueda o Mensaje de Error */}
      {hasError ? (
        <div className="bg-red-50 dark:bg-red-950/50 border border-red-100 dark:border-red-900/60 rounded-3xl p-10 text-center space-y-4 shadow-sm my-8 mx-auto max-w-2xl">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/60 text-red-500 dark:text-red-300 mb-2">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
            </svg>
          </div>
          <h3 className="text-xl font-extrabold text-slate-800 dark:text-slate-100">
            {isEn ? 'Connection error' : 'Problemas de conexión'}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {isEn
              ? 'It looks like there is an internet connection issue or our server is temporarily unreachable. Please reload the page.'
              : 'Parece que tienes problemas con tu red de internet o nuestro servidor está temporalmente inaccesible. Por favor, verifica tu conexión y recarga la página para intentarlo de nuevo.'}
          </p>
        </div>
      ) : (
        <PropertyResultsView
          properties={properties}
          isLoggedIn={isLoggedIn}
          totalCount={totalCount}
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={ITEMS_PER_PAGE}
        />
      )}
    </div>
  );
}

export interface HomeSearchParams {
  query?: string;
  page?: string;
  minPrice?: string;
  maxPrice?: string;
  guests?: string;
  bedrooms?: string;
  bathrooms?: string;
  amenities?: string;
  startDate?: string;
  endDate?: string;
}

export default async function HomeView({
  searchParams,
  locale,
}: {
  searchParams?: Promise<HomeSearchParams>;
  locale: Locale;
}) {
  const resolvedSearchParams = (await searchParams) || {};
  const currentPage = Math.max(1, Number(resolvedSearchParams.page) || 1);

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

  const keyString = `${locale}-${JSON.stringify(resolvedSearchParams)}`;

  return (
    <Suspense
      key={keyString}
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="bg-slate-200 rounded-3xl h-48 sm:h-52 w-full" />
          <div className="bg-slate-200 rounded-2xl h-14 w-full" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="bg-slate-200 rounded-3xl aspect-[4/3] w-full" />
            ))}
          </div>
        </div>
      }
    >
      <HomePageContent filters={filters} currentPage={currentPage} locale={locale} />
    </Suspense>
  );
}
