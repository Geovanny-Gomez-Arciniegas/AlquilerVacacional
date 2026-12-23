'use client';

import { useState } from 'react';
import { PropertyWithPrimaryImage } from '@/app/lib/definitions';
import { CardInicio } from '@/app/ui/inicio/cards';
import ExplorationMap from '@/app/ui/map/exploration-map';
import { Squares2X2Icon, MapIcon } from '@heroicons/react/24/outline';
import { useCurrency } from '@/app/ui/currency-context';
import Pagination from '@/app/ui/inicio/pagination';

interface PropertyResultsViewProps {
  properties: PropertyWithPrimaryImage[];
  isLoggedIn?: boolean;
  totalCount?: number;
  currentPage?: number;
  totalPages?: number;
  pageSize?: number;
}

export default function PropertyResultsView({
  properties,
  isLoggedIn = false,
  totalCount,
  currentPage = 1,
  totalPages = 1,
  pageSize = 12,
}: PropertyResultsViewProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const { locale } = useCurrency();
  const isEn = locale === 'en';
  const effectiveTotal = typeof totalCount === 'number' ? totalCount : properties.length;
  const startItem = effectiveTotal === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(effectiveTotal, startItem + properties.length - 1);

  return (
    <div className="space-y-6">
      
      {/* Barra de estado y alternancia de vista (Lista / Mapa) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
          {effectiveTotal > 0 && totalPages > 1 ? (
            <>
              <span>{isEn ? 'Showing ' : 'Mostrando '}</span>
              <span className="text-slate-900 dark:text-slate-100 font-bold">
                {startItem}–{endItem}
              </span>
              <span>{isEn ? ' of ' : ' de '}</span>
              <span className="text-slate-900 dark:text-slate-100 font-bold">{effectiveTotal}</span>{' '}
              {isEn
                ? effectiveTotal === 1
                  ? 'stay'
                  : 'stays'
                : effectiveTotal === 1
                  ? 'alojamiento'
                  : 'alojamientos'}
            </>
          ) : (
            <>
              <span>{isEn ? 'Search results: ' : 'Resultados de la búsqueda: '}</span>
              <span className="text-slate-900 dark:text-slate-100 font-bold">{effectiveTotal}</span>{' '}
              {isEn
                ? effectiveTotal === 1
                  ? 'stay found'
                  : 'stays found'
                : effectiveTotal === 1
                  ? 'alojamiento encontrado'
                  : 'alojamientos encontrados'}
            </>
          )}
        </div>

        {/* Botón Flotante / Selector de Vista */}
        <div className="bg-slate-100 dark:bg-slate-800 border border-transparent dark:border-slate-700 p-1 rounded-2xl flex items-center gap-1 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Squares2X2Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{isEn ? 'List' : 'Lista'}</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'map'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <MapIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{isEn ? 'Map view' : 'Ver en Mapa'}</span>
          </button>
        </div>
      </div>

      {/* Renderizado de Vista elegida */}
      {properties.length > 0 ? (
        viewMode === 'grid' ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {properties.map((property) => (
                <CardInicio key={property.id} property={property} isLoggedIn={isLoggedIn} />
              ))}
            </div>
            <Pagination totalPages={totalPages} currentPage={currentPage} />
          </>
        ) : (
          <>
            <ExplorationMap properties={properties} />
            <Pagination totalPages={totalPages} currentPage={currentPage} />
          </>
        )
      ) : (
        <div className="bg-white/80 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700 rounded-3xl p-12 text-center max-w-md mx-auto space-y-3 shadow-sm">
          <p className="text-slate-600 dark:text-slate-200 text-sm font-bold">
            {isEn
              ? 'No stays matched your search.'
              : 'No encontramos alojamientos que coincidan con tu búsqueda.'}
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-400">
            {isEn
              ? 'Try adjusting your price range, dates, or selected amenities.'
              : 'Intenta ajustando los filtros de precio, fechas o comodidades seleccionadas.'}
          </p>
        </div>
      )}

    </div>
  );
}
