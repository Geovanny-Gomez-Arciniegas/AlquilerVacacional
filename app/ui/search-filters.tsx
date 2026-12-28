'use client';

import { useState } from 'react';
import { useSearchParams, usePathname, useRouter } from 'next/navigation';
import { useDebouncedCallback } from 'use-debounce';
import { getLocalTodayDateString, addDaysToDateString } from '@/app/lib/utils';
import {
  MagnifyingGlassIcon,
  AdjustmentsHorizontalIcon,
  CalendarDaysIcon,
  UserGroupIcon,
  XMarkIcon,
  FunnelIcon,
} from '@heroicons/react/24/outline';
import {
  FILTER_FEATURED_AMENITY_IDS,
  getAmenityLabel,
  normalizeAmenityList,
} from '@/app/lib/amenities';
import AmenityIcon from '@/app/ui/amenities/amenity-icon';
import { useCurrency } from '@/app/ui/currency-context';
import { AMENITY_EN_LABELS } from '@/app/lib/i18n';

export default function SearchFilters() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { replace } = useRouter();
  const { locale, formatPrice: formatCurrencyPrice } = useCurrency();
  const isEn = locale === 'en';

  // Estados de filtros
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [query, setQuery] = useState(searchParams.get('query') || '');
  const [startDate, setStartDate] = useState(searchParams.get('startDate') || '');
  const [endDate, setEndDate] = useState(searchParams.get('endDate') || '');
  const [guests, setGuests] = useState(Number(searchParams.get('guests')) || 1);
  const [minPrice, setMinPrice] = useState(Number(searchParams.get('minPrice')) || 0);
  const [maxPrice, setMaxPrice] = useState(Number(searchParams.get('maxPrice')) || 1500000);
  const [bedrooms, setBedrooms] = useState(Number(searchParams.get('bedrooms')) || 0);
  const [bathrooms, setBathrooms] = useState(Number(searchParams.get('bathrooms')) || 0);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>(
    searchParams.get('amenities')
      ? normalizeAmenityList(searchParams.get('amenities')!.split(','))
      : []
  );

  // Contar cuántos filtros secundarios están activos
  const activeFiltersCount =
    (minPrice > 0 ? 1 : 0) +
    (maxPrice < 1500000 ? 1 : 0) +
    (bedrooms > 0 ? 1 : 0) +
    (bathrooms > 0 ? 1 : 0) +
    selectedAmenities.length;

  const updateURLParams = useDebouncedCallback((newParamsRecord: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('page', '1');

    Object.entries(newParamsRecord).forEach(([key, val]) => {
      if (val !== undefined && val !== '' && val !== 0) {
        params.set(key, String(val));
      } else {
        params.delete(key);
      }
    });

    replace(`${pathname}?${params.toString()}`);
  }, 300);

  const handleQueryChange = (term: string) => {
    setQuery(term);
    updateURLParams({ query: term });
  };

  const todayStr = getLocalTodayDateString();
  const minEndDate = addDaysToDateString(startDate || todayStr, 1);

  const handleDateChange = (start: string, end: string) => {
    const validStart = start && start < todayStr ? todayStr : start;
    const nextMinEnd = addDaysToDateString(validStart || todayStr, 1);
    let validEnd = end;

    if (validEnd && validEnd < nextMinEnd) {
      validEnd = nextMinEnd;
    }

    setStartDate(validStart);
    setEndDate(validEnd);
    updateURLParams({ startDate: validStart, endDate: validEnd });
  };

  const handleGuestsChange = (g: number) => {
    setGuests(g);
    updateURLParams({ guests: g > 1 ? g : undefined });
  };

  const handleApplyModalFilters = () => {
    const paramsRecord: Record<string, string | number | undefined> = {
      minPrice: minPrice > 0 ? minPrice : undefined,
      maxPrice: maxPrice < 1500000 ? maxPrice : undefined,
      bedrooms: bedrooms > 0 ? bedrooms : undefined,
      bathrooms: bathrooms > 0 ? bathrooms : undefined,
      amenities: selectedAmenities.length > 0 ? selectedAmenities.join(',') : undefined,
    };

    updateURLParams(paramsRecord);
    setIsFilterModalOpen(false);
  };

  const handleResetFilters = () => {
    setMinPrice(0);
    setMaxPrice(1500000);
    setBedrooms(0);
    setBathrooms(0);
    setSelectedAmenities([]);
    setStartDate('');
    setEndDate('');
    setGuests(1);
    setQuery('');

    replace(pathname);
    setIsFilterModalOpen(false);
  };

  const toggleAmenity = (amenity: string) => {
    if (selectedAmenities.includes(amenity)) {
      setSelectedAmenities(selectedAmenities.filter((a) => a !== amenity));
    } else {
      setSelectedAmenities([...selectedAmenities, amenity]);
    }
  };

  const formatPrice = formatCurrencyPrice;

  return (
    <div className="space-y-4">
      
      {/* Barra de Búsqueda Principal */}
      <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 p-2 sm:p-3 rounded-3xl shadow-lg shadow-slate-200/40 dark:shadow-none flex flex-col md:flex-row flex-wrap gap-2 items-center justify-between">
        
        {/* Término / Ciudad */}
        <div className="flex-1 w-full relative flex items-center">
          <MagnifyingGlassIcon className="w-5 h-5 text-emerald-500 absolute left-4" />
          <input
            type="text"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder={
              isEn
                ? 'Where are you going? (Santa Marta, Rodadero, Minca)...'
                : '¿A dónde quieres ir? (Santa Marta, Rodadero, Minca)...'
            }
            className="w-full pl-11 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900/70 hover:bg-slate-100/70 dark:hover:bg-slate-900 focus:bg-white dark:focus:bg-slate-900 border border-slate-100 dark:border-slate-700 focus:border-emerald-500 rounded-2xl text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
        </div>

        {/* Fechas */}
        <div className="flex flex-col md:flex-row gap-2 w-full md:w-auto overflow-x-auto py-1">
          <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-700 rounded-2xl p-1.5 px-3">
            <CalendarDaysIcon className="w-4 h-4 text-emerald-500 shrink-0" />
            <input
              type="date"
              value={startDate}
              min={todayStr}
              onChange={(e) => handleDateChange(e.target.value, endDate)}
              className="bg-transparent text-[11px] font-bold text-slate-700 dark:text-slate-200 dark:[color-scheme:dark] focus:outline-none cursor-pointer"
            />
            <span className="text-slate-300 dark:text-slate-600 text-xs font-bold">-</span>
            <input
              type="date"
              value={endDate}
              min={minEndDate}
              onChange={(e) => handleDateChange(startDate, e.target.value)}
              className="bg-transparent text-[11px] font-bold text-slate-700 dark:text-slate-200 dark:[color-scheme:dark] focus:outline-none cursor-pointer"
            />
          </div>

          {/* Huéspedes */}
          <div className="flex flex-col md:flex-row items-center gap-2 md:gap-4 flex-wrap w-full">
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-700 rounded-2xl px-3 py-2 w-full md:w-auto">
              <UserGroupIcon className="w-4 h-4 text-emerald-500" />
              <select
                value={guests}
                onChange={(e) => handleGuestsChange(Number(e.target.value))}
                className="w-full bg-transparent text-xs font-bold text-slate-700 dark:text-slate-200 dark:[color-scheme:dark] focus:outline-none cursor-pointer"
              >
                {[1, 2, 3, 4, 5, 6, 8, 10].map((num) => (
                  <option key={num} value={num}>
                    {num}{' '}
                    {isEn
                      ? num === 1
                        ? 'guest'
                        : 'guests'
                      : num === 1
                        ? 'huésped'
                        : 'huéspedes'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Botón Abrir Modal Filtros Avanzados */}
          <button
            type="button"
            onClick={() => setIsFilterModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white rounded-2xl text-xs font-bold transition-all shadow-md shrink-0 relative w-full md:w-auto"
          >
            <AdjustmentsHorizontalIcon className="w-4 h-4 text-emerald-400" />
            <span>{isEn ? 'Filters' : 'Filtros'}</span>
            {activeFiltersCount > 0 && (
              <span className="bg-emerald-500 text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center -mr-1 shadow-sm">
                {activeFiltersCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Badges de Filtros Activos si existen */}
      {(activeFiltersCount > 0 || startDate || endDate || guests > 1) && (
        <div className="flex flex-wrap items-center gap-2 px-1">
          <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">
            {isEn ? 'Applied filters:' : 'Filtros aplicados:'}
          </span>
          {startDate && endDate && (
            <span className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-xs font-semibold px-3 py-1 rounded-full flex items-center gap-1">
              🗓️ {startDate} {isEn ? 'to' : 'al'} {endDate}
            </span>
          )}
          {guests > 1 && (
            <span className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-xs font-semibold px-3 py-1 rounded-full flex items-center gap-1">
              👥 {guests} {isEn ? 'guests' : 'huéspedes'}
            </span>
          )}
          {minPrice > 0 && (
            <span className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-xs font-semibold px-3 py-1 rounded-full flex items-center gap-1">
              💰 Min: {formatPrice(minPrice)}
            </span>
          )}
          {maxPrice < 1500000 && (
            <span className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-xs font-semibold px-3 py-1 rounded-full flex items-center gap-1">
              💰 Max: {formatPrice(maxPrice)}
            </span>
          )}
          {selectedAmenities.map((amenity) => {
            const amenityLabel = isEn
              ? AMENITY_EN_LABELS[amenity]?.label || getAmenityLabel(amenity)
              : getAmenityLabel(amenity);
            return (
              <span key={amenity} className="bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60 text-xs font-semibold px-3 py-1 rounded-full inline-flex items-center gap-1.5">
                <AmenityIcon amenityId={amenity} className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300 shrink-0" />
                <span>{amenityLabel}</span>
              </span>
            );
          })}

          <button
            onClick={handleResetFilters}
            className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:underline ml-2"
          >
            {isEn ? 'Clear all' : 'Limpiar todo'}
          </button>
        </div>
      )}

      {/* MODAL DE FILTROS AVANZADOS */}
      {isFilterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-100 dark:border-slate-700">
            
            {/* Header del Modal */}
            <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100 dark:border-slate-700">
              <h3 className="text-lg font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <FunnelIcon className="w-5 h-5 text-emerald-500" />
                <span>{isEn ? 'Advanced Filters' : 'Filtros Avanzados'}</span>
              </h3>
              <button
                onClick={() => setIsFilterModalOpen(false)}
                className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Cuerpo Scrollable */}
            <div className="overflow-y-auto p-6 space-y-6 flex-1">
              
              {/* Rango de Precios */}
              <div className="space-y-3">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                  {isEn ? 'Nightly Price Range' : 'Rango de Precio por Noche (COP)'}
                </label>
                <div className="flex items-center justify-between text-xs font-black text-emerald-600 dark:text-emerald-400 bg-slate-50 dark:bg-slate-900/70 p-3 rounded-2xl border border-slate-100 dark:border-slate-700">
                  <span>{formatPrice(minPrice)}</span>
                  <span>-</span>
                  <span>{formatPrice(maxPrice)}</span>
                </div>
                <div className="flex gap-4 items-center pt-1">
                  <input
                    type="range"
                    min={0}
                    max={2000000}
                    step={50000}
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Habitaciones y Baños */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                    {isEn ? 'Bedrooms' : 'Habitaciones'}
                  </label>
                  <div className="flex gap-1">
                    {[0, 1, 2, 3, 4].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setBedrooms(num)}
                        className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all ${
                          bedrooms === num
                            ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                            : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {num === 0 ? (isEn ? 'Any' : 'Cualquiera') : `${num}+`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                    {isEn ? 'Bathrooms' : 'Baños'}
                  </label>
                  <div className="flex gap-1">
                    {[0, 1, 2, 3].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setBathrooms(num)}
                        className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all ${
                          bathrooms === num
                            ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                            : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {num === 0 ? (isEn ? 'Any' : 'Cualquiera') : `${num}+`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Comodidades */}
              <div className="space-y-3 pt-2">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                  {isEn ? 'Amenities & Services' : 'Comodidades y Servicios'}
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {FILTER_FEATURED_AMENITY_IDS.map((amenityId) => {
                    const isSelected = selectedAmenities.includes(amenityId);
                    const label = isEn
                      ? AMENITY_EN_LABELS[amenityId]?.label || getAmenityLabel(amenityId)
                      : getAmenityLabel(amenityId);
                    return (
                      <button
                        key={amenityId}
                        type="button"
                        onClick={() => toggleAmenity(amenityId)}
                        className={`p-3 rounded-2xl border text-left text-xs font-semibold flex items-center justify-between gap-2 transition-all ${
                          isSelected
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-950 dark:text-emerald-200 font-bold'
                            : 'bg-slate-50 dark:bg-slate-900/70 border-slate-100 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-700/70'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <AmenityIcon
                            amenityId={amenityId}
                            className={`w-4 h-4 shrink-0 ${
                              isSelected ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400'
                            }`}
                          />
                          <span className="truncate">{label}</span>
                        </span>
                        {isSelected && <span className="text-emerald-600 dark:text-emerald-400 text-sm shrink-0">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

            </div>

            {/* Footer del Modal */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/70 border-t border-slate-100 dark:border-slate-700 flex justify-between items-center">
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 underline"
              >
                {isEn ? 'Clear all' : 'Limpiar todo'}
              </button>
              <button
                type="button"
                onClick={handleApplyModalFilters}
                className="px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-2xl shadow-md transition-all"
              >
                {isEn ? 'Apply Filters' : 'Aplicar Filtros'}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
