'use client';

import { useMemo, useState } from 'react';
import {
  MagnifyingGlassIcon,
  XMarkIcon,
  CheckIcon,
  ChevronDownIcon,
} from '@heroicons/react/24/outline';
import {
  AMENITIES_CATALOG,
  AMENITY_CATEGORIES,
  AmenityCategoryId,
  findAmenityDefinition,
  normalizeAmenityList,
} from '@/app/lib/amenities';
import AmenityIcon from './amenity-icon';
import { useCurrency } from '@/app/ui/currency-context';
import { AMENITY_CATEGORY_EN_TITLES, AMENITY_EN_LABELS } from '@/app/lib/i18n';

interface AmenitiesSelectorProps {
  selected: string[];
  onChange: (nextAmenities: string[]) => void;
  accent?: 'emerald' | 'rose';
}

function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function AmenitiesSelector({
  selected,
  onChange,
  accent = 'emerald',
}: AmenitiesSelectorProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | 'selected' | AmenityCategoryId>('all');
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const { locale } = useCurrency();
  const isEn = locale === 'en';

  const normalizedSelected = useMemo(() => normalizeAmenityList(selected), [selected]);
  const selectedSet = useMemo(() => new Set(normalizedSelected), [normalizedSelected]);

  const includedCount = useMemo(
    () =>
      normalizedSelected.filter((id) => !findAmenityDefinition(id)?.isNotIncluded).length,
    [normalizedSelected]
  );

  const toggleAmenity = (amenityId: string) => {
    const def = findAmenityDefinition(amenityId);
    const exists = selectedSet.has(amenityId);

    if (exists) {
      onChange(normalizedSelected.filter((item) => item !== amenityId));
      return;
    }

    let next = [...normalizedSelected];
    if (def?.mutuallyExclusiveWith) {
      next = next.filter((item) => item !== def.mutuallyExclusiveWith);
    }
    next.push(amenityId);
    onChange(next);
  };

  const toggleCategoryCollapse = (catId: string) => {
    setCollapsedCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const query = normalizeSearch(searchTerm);

  const filteredSections = useMemo(() => {
    return AMENITY_CATEGORIES.map((category) => {
      if (activeCategory !== 'all' && activeCategory !== 'selected' && category.id !== activeCategory) {
        return null;
      }

      const items = AMENITIES_CATALOG.filter((item) => {
        if (item.category !== category.id) return false;
        if (activeCategory === 'selected' && !selectedSet.has(item.id)) return false;
        if (!query) return true;
        const enInfo = AMENITY_EN_LABELS[item.id];
        const catEn = AMENITY_CATEGORY_EN_TITLES[category.id] || '';
        const haystack = normalizeSearch(
          `${item.label} ${item.subtitle || ''} ${enInfo?.label || ''} ${enInfo?.subtitle || ''} ${category.title} ${catEn} ${(item.aliases || []).join(' ')}`
        );
        return haystack.includes(query);
      });

      if (items.length === 0) return null;

      const selectedInCategory = AMENITIES_CATALOG.filter(
        (item) => item.category === category.id && selectedSet.has(item.id)
      ).length;

      return {
        category,
        items,
        selectedInCategory,
      };
    }).filter(Boolean) as Array<{
      category: (typeof AMENITY_CATEGORIES)[number];
      items: typeof AMENITIES_CATALOG;
      selectedInCategory: number;
    }>;
  }, [activeCategory, query, selectedSet]);

  // Conservar comodidades personalizadas/heredadas no catalogadas si existieran en BD
  const customSelectedItems = useMemo(
    () => normalizedSelected.filter((id) => !findAmenityDefinition(id)),
    [normalizedSelected]
  );

  const isRose = accent === 'rose';
  const activeCardClasses = isRose
    ? 'bg-rose-50/90 border-rose-400 text-rose-950 ring-1 ring-rose-300/60'
    : 'bg-emerald-50/90 border-emerald-500 text-emerald-950 ring-1 ring-emerald-400/50';
  const activeIconWrapClasses = isRose
    ? 'bg-rose-100 text-rose-700'
    : 'bg-emerald-100 text-emerald-700';
  const activeCheckClasses = isRose
    ? 'bg-rose-500 border-rose-500 text-white'
    : 'bg-emerald-500 border-emerald-500 text-white';
  const activePillClasses = isRose
    ? 'bg-rose-600 text-white border-rose-600'
    : 'bg-slate-900 text-white border-slate-900';
  const badgeCountClasses = isRose
    ? 'bg-rose-100 text-rose-700'
    : 'bg-emerald-100 text-emerald-700';

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
      {/* Encabezado */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="block text-xs font-extrabold text-slate-800">
            {isEn ? 'What this place offers (Amenities & icons)' : 'Lo que este lugar ofrece (Comodidades e íconos)'}
          </label>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {isEn
              ? 'Select available amenities and house rules to display them with clear icons to guests.'
              : 'Selecciona los servicios y elementos disponibles para mostrarlos con íconos claros al huésped.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${badgeCountClasses}`}>
            {includedCount}{' '}
            {isEn
              ? includedCount === 1
                ? 'amenity'
                : 'amenities'
              : includedCount === 1
                ? 'servicio'
                : 'servicios'}
          </span>
          {normalizedSelected.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-[11px] font-bold text-slate-400 hover:text-rose-600 transition-colors"
            >
              {isEn ? 'Clear' : 'Limpiar'}
            </button>
          )}
        </div>
      </div>

      {/* Buscador interno */}
      <div className="relative">
        <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={
            isEn
              ? 'Search amenities (e.g. pool, wifi, coffee maker, beach, washer...)'
              : 'Busca comodidades (ej. piscina, wifi, cafetera, playa, lavadora...)'
          }
          className="w-full pl-10 pr-9 py-2.5 bg-white border border-slate-200 rounded-full text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            aria-label={isEn ? 'Clear amenity search' : 'Limpiar búsqueda de comodidades'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <XMarkIcon className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Filtro rápido por categoría */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`px-3 py-1.5 rounded-full text-[11px] font-bold border whitespace-nowrap transition-colors ${
            activeCategory === 'all'
              ? activePillClasses
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
        >
          {isEn ? 'All' : 'Todas'}
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('selected')}
          className={`px-3 py-1.5 rounded-full text-[11px] font-bold border whitespace-nowrap transition-colors ${
            activeCategory === 'selected'
              ? activePillClasses
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
        >
          {isEn ? `Selected (${normalizedSelected.length})` : `Seleccionadas (${normalizedSelected.length})`}
        </button>
        {AMENITY_CATEGORIES.map((cat) => {
          const count = AMENITIES_CATALOG.filter(
            (a) => a.category === cat.id && selectedSet.has(a.id)
          ).length;
          const catTitle = isEn
            ? AMENITY_CATEGORY_EN_TITLES[cat.id] || cat.title
            : cat.title;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold border whitespace-nowrap transition-colors ${
                activeCategory === cat.id
                  ? activePillClasses
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {catTitle}
              {count > 0 ? ` (${count})` : ''}
            </button>
          );
        })}
      </div>

      {/* Lista categorizada con scroll interno */}
      <div className="max-h-80 overflow-y-auto pr-1 space-y-4">
        {filteredSections.length > 0 ? (
          filteredSections.map(({ category, items, selectedInCategory }) => {
            const isCollapsed = !query && activeCategory === 'all' && Boolean(collapsedCategories[category.id]);
            const catTitle = isEn
              ? AMENITY_CATEGORY_EN_TITLES[category.id] || category.title
              : category.title;
            return (
              <div
                key={category.id}
                className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleCategoryCollapse(category.id)}
                  className="w-full px-4 py-2.5 flex items-center justify-between gap-2 bg-slate-50/70 hover:bg-slate-100/70 transition-colors text-left"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-slate-800">{catTitle}</span>
                      {selectedInCategory > 0 && (
                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${badgeCountClasses}`}>
                          {selectedInCategory}
                        </span>
                      )}
                    </div>
                    {category.description && (
                      <p className="text-[10px] text-slate-500 mt-0.5">{category.description}</p>
                    )}
                  </div>
                  <ChevronDownIcon
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      isCollapsed ? '-rotate-90' : ''
                    }`}
                  />
                </button>

                {!isCollapsed && (
                  <div className="p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {items.map((amenity) => {
                      const isSelected = selectedSet.has(amenity.id);
                      const enItem = isEn ? AMENITY_EN_LABELS[amenity.id] : undefined;
                      const displayLabel = enItem?.label || amenity.label;
                      const displaySubtitle = enItem ? enItem.subtitle ?? amenity.subtitle : amenity.subtitle;
                      return (
                        <button
                          key={amenity.id}
                          type="button"
                          onClick={() => toggleAmenity(amenity.id)}
                          aria-pressed={isSelected}
                          className={`group flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                            isSelected
                              ? activeCardClasses
                              : 'bg-white border-slate-200/80 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? activeIconWrapClasses
                                : 'bg-slate-100 text-slate-700 group-hover:bg-slate-200/70'
                            }`}
                          >
                            <AmenityIcon amenityId={amenity.id} className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1 pt-0.5">
                            <span
                              className={`block text-xs font-semibold leading-snug ${
                                amenity.isNotIncluded ? 'line-through decoration-slate-400' : ''
                              }`}
                            >
                              {displayLabel}
                            </span>
                            {displaySubtitle && (
                              <span className="block text-[10px] text-slate-500 leading-snug mt-0.5">
                                {displaySubtitle}
                              </span>
                            )}
                          </div>
                          <span
                            className={`w-4 h-4 mt-1 rounded flex items-center justify-center border shrink-0 transition-colors ${
                              isSelected ? activeCheckClasses : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isSelected && <CheckIcon className="w-3 h-3 stroke-[3]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 text-center">
            <p className="text-xs font-semibold text-slate-500">
              {activeCategory === 'selected'
                ? isEn
                  ? 'You have not selected any amenities yet.'
                  : 'Aún no has seleccionado ninguna comodidad.'
                : isEn
                  ? `No amenities matched "${searchTerm}".`
                  : `No encontramos comodidades para "${searchTerm}".`}
            </p>
          </div>
        )}

        {/* Comodidades heredadas personalizadas si existieran */}
        {customSelectedItems.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3 space-y-2">
            <span className="text-[11px] font-bold text-slate-600">
              {isEn ? 'Other saved amenities' : 'Otras comodidades guardadas'}
            </span>
            <div className="flex flex-wrap gap-2">
              {customSelectedItems.map((custom) => (
                <button
                  key={custom}
                  type="button"
                  onClick={() => toggleAmenity(custom)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${activeCardClasses}`}
                >
                  <AmenityIcon amenityId={custom} className="w-4 h-4" />
                  <span>{custom}</span>
                  <XMarkIcon className="w-3.5 h-3.5 opacity-70" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
