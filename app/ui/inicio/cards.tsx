'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { PropertyWithPrimaryImage } from '@/app/lib/definitions';
import BookingModal from '@/app/ui/inicio/booking-modal';
import {
  findAmenityDefinition,
  getFeaturedAmenitiesForPreview,
  normalizeAmenityList,
} from '@/app/lib/amenities';
import AmenityIcon from '@/app/ui/amenities/amenity-icon';
import { useCurrency } from '@/app/ui/currency-context';
import {
  AMENITY_EN_LABELS,
  getLocalizedPropertyPath,
  getLocalizedPropertyText,
  translateCategoryLabel,
} from '@/app/lib/i18n';
import { getActiveBedItems } from '@/app/lib/beds';
import BedIcon from '@/app/ui/beds/bed-icon';
import { 
  StarIcon, 
  MapPinIcon, 
  UsersIcon,
} from '@heroicons/react/24/solid';

interface CardInicioProps {
  property: PropertyWithPrimaryImage;
  isLoggedIn?: boolean;
}

export function CardInicio({ property, isLoggedIn = false }: CardInicioProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { locale, formatPrice, formatReference } = useCurrency();
  const isEn = locale === 'en';
  const detailHref = getLocalizedPropertyPath(property.id, locale);
  const { title: localizedTitle } = getLocalizedPropertyText(property, locale);
  const referencePrice = formatReference(property.price_per_night);

  const includedAmenities = normalizeAmenityList(property.amenities).filter(
    (id) => !findAmenityDefinition(id)?.isNotIncluded
  );
  const featuredAmenities = getFeaturedAmenitiesForPreview(includedAmenities, 3);
  const activeBeds = getActiveBedItems(property.beds_config, locale);
  const visibleBeds = activeBeds.slice(0, 2);
  const extraBedsCount = Math.max(0, activeBeds.length - visibleBeds.length);

  return (
    <>
      <div className="group bg-white dark:bg-slate-800 rounded-3xl overflow-hidden border border-slate-100 dark:border-slate-700/80 hover:border-slate-200 dark:hover:border-slate-600 shadow-sm hover:shadow-xl dark:shadow-none hover:-translate-y-[3px] transition-all duration-350 flex flex-col h-full">
        
        {/* Imagen del Alojamiento */}
        <Link href={detailHref} className="relative w-full aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-700 block group/img">
          {property.image_url ? (
            <Image
              src={property.image_url}
              alt={localizedTitle}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover group-hover/img:scale-105 transition-transform duration-500"
              unoptimized
            />
          ) : (
            <div className="w-full h-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-400 dark:text-slate-400">
              {isEn ? 'No Image' : 'Sin Imagen'}
            </div>
          )}

          {/* Categoría Badge */}
          <div className="absolute top-3.5 left-3.5 z-10">
            <span className="bg-white/90 dark:bg-slate-900/85 backdrop-blur-md text-emerald-800 dark:text-emerald-300 font-extrabold text-[10px] uppercase tracking-wider px-3 py-1 rounded-full shadow-sm border border-white/50 dark:border-slate-700/70">
              {translateCategoryLabel(property.category, locale)}
            </span>
          </div>

          {/* Calificación Badge */}
          {property.rating && (
            <div className="absolute top-3.5 right-3.5 z-10">
              <div className="bg-slate-900/80 backdrop-blur-md text-white font-extrabold text-[11px] px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm border border-slate-700/50">
                <StarIcon className="w-3.5 h-3.5 text-amber-400" />
                <span>{Number(property.rating).toFixed(1)}</span>
              </div>
            </div>
          )}
        </Link>

        {/* Detalles del Alojamiento */}
        <div className="p-5 flex flex-col justify-between flex-1 space-y-4">
          <div className="space-y-2">
            {/* Ubicación */}
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-xs font-semibold">
              <MapPinIcon className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="line-clamp-1">{property.city}, {property.country}</span>
            </div>

            {/* Título */}
            <Link href={detailHref}>
              <h3 className="text-base font-extrabold text-slate-800 dark:text-slate-100 line-clamp-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                {localizedTitle}
              </h3>
            </Link>

            {/* Capacidad y Distribución */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-1 font-medium">
              <div className="flex items-center gap-1">
                <UsersIcon className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                <span>{property.max_guests} {isEn ? 'guests' : 'huésp.'}</span>
              </div>
              <span>•</span>
              <span>{property.bedrooms} {isEn ? (property.bedrooms === 1 ? 'bed' : 'beds') : 'hab'}</span>
              <span>•</span>
              <span>
                {property.bathrooms}{' '}
                {isEn
                  ? Number(property.bathrooms) === 1
                    ? 'bath'
                    : 'baths'
                  : Number(property.bathrooms) === 1
                    ? 'baño'
                    : 'baños'}
              </span>
              {visibleBeds.length > 0 && (
                <>
                  <span>•</span>
                  <span
                    className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300"
                    title={activeBeds.map((b) => b.label).join(', ')}
                  >
                    <BedIcon kind={visibleBeds[0].iconKind} className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      {visibleBeds.map((b) => b.label).join(' · ')}
                      {extraBedsCount > 0
                        ? isEn
                          ? ` (+${extraBedsCount} more)`
                          : ` (+${extraBedsCount} más)`
                        : ''}
                    </span>
                  </span>
                </>
              )}
            </div>

            {/* Comodidades destacadas */}
            {featuredAmenities.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2">
                {featuredAmenities.map((amenity) => {
                  const label = isEn
                    ? AMENITY_EN_LABELS[amenity.id]?.label || amenity.label
                    : amenity.label;
                  return (
                    <span
                      key={amenity.id}
                      className="inline-flex items-center gap-1 bg-slate-100/90 dark:bg-slate-700/70 text-slate-700 dark:text-slate-200 text-[10px] font-semibold px-2 py-0.5 rounded-md max-w-[155px]"
                    >
                      <AmenityIcon amenityId={amenity.id} className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                      <span className="truncate">{label}</span>
                    </span>
                  );
                })}
                {includedAmenities.length > 3 && (
                  <span className="text-[10px] text-slate-400 font-semibold">
                    +{includedAmenities.length - 3} {isEn ? 'more' : 'más'}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Precio y Acción */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-700/80 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                {isEn ? 'Per night' : 'Precio noche'}
              </span>
              <span className="text-lg font-extrabold text-slate-800 dark:text-slate-100 bg-gradient-to-r from-slate-900 to-slate-700 dark:from-slate-100 dark:to-slate-300 bg-clip-text text-transparent">
                {formatPrice(property.price_per_night)}
              </span>
              {referencePrice && (
                <span className="block text-[10px] font-medium text-slate-400 truncate">
                  {referencePrice}
                </span>
              )}
            </div>
            
            <button 
              onClick={() => setIsModalOpen(true)}
              className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-xs tracking-wide uppercase rounded-xl shadow-md hover:shadow-lg shadow-emerald-50 dark:shadow-none hover:shadow-emerald-100 dark:hover:shadow-none transition-all hover:-translate-y-[1px] active:translate-y-0 cursor-pointer shrink-0"
            >
              {isEn ? 'Book' : 'Reservar'}
            </button>
          </div>
        </div>
      </div>

      {/* Modal interactivo */}
      <BookingModal 
        property={property as any} 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        isLoggedIn={isLoggedIn}
      />
    </>
  );
}
