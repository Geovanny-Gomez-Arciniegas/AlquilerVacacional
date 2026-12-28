'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';
import {
  findAmenityDefinition,
  getFeaturedAmenitiesForPreview,
  groupPropertyAmenities,
  normalizeAmenityList,
} from '@/app/lib/amenities';
import AmenityIcon from './amenity-icon';
import { useCurrency } from '@/app/ui/currency-context';
import { AMENITY_CATEGORY_EN_TITLES, AMENITY_EN_LABELS } from '@/app/lib/i18n';

interface PropertyAmenitiesProps {
  amenities: string[];
}

function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function PropertyAmenities({ amenities }: PropertyAmenitiesProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { locale } = useCurrency();
  const isEn = locale === 'en';

  const getLocalizedItem = useCallback(
    (item: { id: string; label: string; subtitle?: string; isNotIncluded?: boolean }) => {
      if (!isEn) return item;
      const enItem = AMENITY_EN_LABELS[item.id];
      if (!enItem) return item;
      return {
        ...item,
        label: enItem.label,
        subtitle: enItem.subtitle ?? item.subtitle,
      };
    },
    [isEn]
  );

  const normalized = useMemo(() => normalizeAmenityList(amenities), [amenities]);

  const featuredPreview = useMemo(
    () => getFeaturedAmenitiesForPreview(normalized, 10).map(getLocalizedItem),
    [normalized, getLocalizedItem]
  );

  const groupedSections = useMemo(
    () =>
      groupPropertyAmenities(normalized).map((section) => ({
        category: {
          ...section.category,
          title: isEn
            ? AMENITY_CATEGORY_EN_TITLES[section.category.id] || section.category.title
            : section.category.title,
        },
        items: section.items.map(getLocalizedItem),
      })),
    [normalized, isEn, getLocalizedItem]
  );

  const includedCount = useMemo(
    () =>
      normalized.filter((id) => !findAmenityDefinition(id)?.isNotIncluded).length,
    [normalized]
  );

  const notIncludedItems = useMemo(
    () =>
      groupedSections
        .filter((s) => s.category.id === 'no_incluidos')
        .flatMap((s) => s.items),
    [groupedSections]
  );

  // Cerrar con tecla Escape y bloquear scroll de fondo cuando el modal esté abierto
  useEffect(() => {
    if (!isModalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsModalOpen(false);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isModalOpen]);

  const filteredSections = useMemo(() => {
    const query = normalizeSearch(searchQuery);
    if (!query) return groupedSections;

    return groupedSections
      .map((section) => {
        const categoryMatches = normalizeSearch(section.category.title).includes(query);
        const matchingItems = categoryMatches
          ? section.items
          : section.items.filter((item) =>
              normalizeSearch(`${item.label} ${item.subtitle || ''}`).includes(query)
            );
        if (matchingItems.length === 0) return null;
        return { ...section, items: matchingItems };
      })
      .filter(Boolean) as typeof groupedSections;
  }, [groupedSections, searchQuery]);

  if (normalized.length === 0) {
    return (
      <div className="space-y-3 pb-6 border-b border-slate-100 dark:border-slate-800">
        <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          {isEn ? 'What this place offers' : 'Lo que este lugar ofrece'}
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {isEn
            ? 'The host has not specified the amenities for this property yet.'
            : 'El anfitrión aún no ha especificado las comodidades de este alojamiento.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8 border-b border-slate-100 dark:border-slate-800">
      <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
        {isEn ? 'What this place offers' : 'Lo que este lugar ofrece'}
      </h3>

      {/* Vista previa de 2 columnas (hasta 10 servicios destacados, estilo limpio con íconos) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
        {featuredPreview.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-3.5 text-slate-800 dark:text-slate-200"
          >
            <AmenityIcon
              amenityId={item.id}
              className="w-6 h-6 text-slate-800 dark:text-slate-300 shrink-0"
            />
            <span className="text-[15px] leading-snug">{item.label}</span>
          </div>
        ))}

        {/* Si solo hay elementos "no incluidos" y pocos incluidos, mostrar también en preview */}
        {featuredPreview.length < 10 &&
          notIncludedItems.slice(0, 10 - featuredPreview.length).map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-3.5 text-slate-500 dark:text-slate-500"
            >
              <AmenityIcon
                amenityId={item.id}
                className="w-6 h-6 text-slate-500 shrink-0"
              />
              <span className="text-[15px] leading-snug line-through">
                {item.label}
              </span>
            </div>
          ))}
      </div>

      {/* Botón "Mostrar los X servicios" */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => {
            setSearchQuery('');
            setIsModalOpen(true);
          }}
          className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-slate-100 transition-colors"
        >
          {isEn
            ? includedCount === 1
              ? 'Show 1 amenity'
              : includedCount > 1
                ? `Show all ${includedCount} amenities`
                : 'View amenity details'
            : includedCount === 1
              ? 'Mostrar 1 servicio'
              : includedCount > 1
                ? `Mostrar los ${includedCount} servicios`
                : 'Ver detalles de servicios'}
        </button>
      </div>

      {/* Modal completo con categorías y buscador */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-sm p-4 animate-in fade-in duration-150"
          onClick={() => setIsModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="property-amenities-modal-title"
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-2xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden border border-slate-100 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header del modal */}
            <div className="px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-700 space-y-4 shrink-0">
              <div className="flex items-center justify-between gap-4">
                <h2
                  id="property-amenities-modal-title"
                  className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight"
                >
                  {isEn ? 'What this place offers' : 'Lo que este lugar ofrece'}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  aria-label={isEn ? 'Close' : 'Cerrar'}
                  className="p-2 rounded-full text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>

              {/* Buscador "Busca comodidades" */}
              <div className="relative">
                <MagnifyingGlassIcon className="w-5 h-5 text-slate-600 dark:text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isEn ? 'Search amenities' : 'Busca comodidades'}
                  className="w-full pl-11 pr-10 py-3 bg-white dark:bg-slate-900/70 border border-slate-300 dark:border-slate-700 rounded-full text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-emerald-500 transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label={isEn ? 'Clear search' : 'Limpiar búsqueda'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <XMarkIcon className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Lista categorizada */}
            <div className="overflow-y-auto px-6 py-6 space-y-8 flex-1">
              {filteredSections.length > 0 ? (
                filteredSections.map(({ category, items }) => (
                  <section key={category.id} className="space-y-1">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 pb-2">
                      {category.title}
                    </h3>
                    <div className="divide-y divide-slate-200/75 dark:divide-slate-700/80">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start gap-4 py-4"
                        >
                          <AmenityIcon
                            amenityId={item.id}
                            className={`w-6 h-6 shrink-0 mt-0.5 ${
                              item.isNotIncluded ? 'text-slate-600 dark:text-slate-500' : 'text-slate-900 dark:text-slate-200'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-[15px] leading-snug ${
                                item.isNotIncluded
                                  ? 'line-through text-slate-700 dark:text-slate-500'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {item.label}
                            </p>
                            {item.subtitle && (
                              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                                {item.subtitle}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                ))
              ) : (
                <div className="py-12 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {isEn
                      ? `No amenities matched "${searchQuery}".`
                      : `No encontramos ninguna comodidad que coincida con "${searchQuery}".`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-xs font-bold text-emerald-600 hover:underline"
                  >
                    {isEn ? 'Show all amenities' : 'Ver todos los servicios'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
