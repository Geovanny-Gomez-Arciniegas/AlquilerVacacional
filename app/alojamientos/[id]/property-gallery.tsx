'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Image from 'next/image';
import { useCurrency } from '@/app/ui/currency-context';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  XMarkIcon,
  Squares2X2Icon,
  ArrowsPointingOutIcon,
  MagnifyingGlassPlusIcon,
  MagnifyingGlassMinusIcon,
  SparklesIcon,
  CameraIcon,
} from '@heroicons/react/24/outline';
import { StarIcon } from '@heroicons/react/24/solid';

export interface GalleryImage {
  id: string;
  url: string;
  is_primary?: boolean;
}

interface PropertyGalleryProps {
  images: GalleryImage[];
  title: string;
  city: string;
  category: string;
  rating?: number;
  pricePerNight?: number;
}

export default function PropertyGallery({
  images,
  title,
  city,
  category,
  rating,
  pricePerNight,
}: PropertyGalleryProps) {
  const safeImages = images.filter((img) => Boolean(img?.url));
  const total = safeImages.length;

  const [activeIndex, setActiveIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxMode, setLightboxMode] = useState<'carousel' | 'grid'>('carousel');
  const [isZoomed, setIsZoomed] = useState(false);

  const touchStartXRef = useRef<number | null>(null);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lightboxThumbRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    setIsZoomed(false);
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  const goNext = useCallback(() => {
    if (total <= 1) return;
    setIsZoomed(false);
    setActiveIndex((prev) => (prev + 1) % total);
  }, [total]);

  // Precargar imagen siguiente y anterior para transiciones instantáneas
  useEffect(() => {
    if (total <= 1) return;
    const nextIdx = (activeIndex + 1) % total;
    const prevIdx = (activeIndex - 1 + total) % total;
    [safeImages[nextIdx]?.url, safeImages[prevIdx]?.url].forEach((url) => {
      if (url) {
        const preload = new window.Image();
        preload.src = url;
      }
    });
  }, [activeIndex, total, safeImages]);

  // Mantener la miniatura activa centrada en la tira de miniaturas
  useEffect(() => {
    const el = isLightboxOpen
      ? lightboxThumbRefs.current[activeIndex]
      : thumbRefs.current[activeIndex];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeIndex, isLightboxOpen]);

  // Navegación por teclado y bloqueo de scroll cuando el Lightbox está abierto
  useEffect(() => {
    if (!isLightboxOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLightboxOpen(false);
        setIsZoomed(false);
      } else if (lightboxMode === 'carousel' && e.key === 'ArrowRight') {
        goNext();
      } else if (lightboxMode === 'carousel' && e.key === 'ArrowLeft') {
        goPrev();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isLightboxOpen, lightboxMode, goNext, goPrev]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = touchStartXRef.current - endX;
    touchStartXRef.current = null;

    if (Math.abs(delta) > 45) {
      if (delta > 0) goNext();
      else goPrev();
    }
  };

  const openLightboxAt = (index: number, mode: 'carousel' | 'grid' = 'carousel') => {
    setActiveIndex(index);
    setLightboxMode(mode);
    setIsZoomed(false);
    setIsLightboxOpen(true);
  };

  const handleReserveFromLightbox = () => {
    setIsLightboxOpen(false);
    setIsZoomed(false);
    setTimeout(() => {
      document.getElementById('booking-widget-form')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 100);
  };

  const { locale, formatPrice } = useCurrency();
  const isEn = locale === 'en';

  if (total === 0) {
    return (
      <div className="w-full aspect-[16/9] rounded-3xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-slate-400 gap-2">
        <CameraIcon className="w-10 h-10" />
        <span className="text-sm font-medium">
          {isEn
            ? 'This property has no uploaded photos yet'
            : 'Este alojamiento aún no tiene fotos cargadas'}
        </span>
      </div>
    );
  }

  return (
    <section aria-label={isEn ? `Photo gallery of ${title}` : `Galería de fotos de ${title}`} className="space-y-3">
      {/* ESCENARIO PRINCIPAL: Carrusel Hero único a ancho completo */}
      <div className="rounded-3xl overflow-hidden shadow-lg shadow-slate-900/5 border border-slate-200/70 bg-slate-900">
        {/* Carrusel Principal (Interactivo con flechas y swipe) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative w-full aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:h-[500px] bg-slate-900 overflow-hidden group"
        >
          <Image
            key={safeImages[activeIndex].id || activeIndex}
            src={safeImages[activeIndex].url}
            alt={`${title} - Fotografía ${activeIndex + 1} de ${total}`}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 1152px"
            onClick={() => openLightboxAt(activeIndex, 'carousel')}
            className="object-cover cursor-zoom-in transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            unoptimized
          />

          {/* Degradado sutil inferior y superior para contraste editorial */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-slate-950/55 via-slate-950/15 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-transparent" />

          {/* Badges superiores de confianza / marketing */}
          <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 pointer-events-none">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-950/65 backdrop-blur-md border border-white/15 text-white text-[11px] font-bold shadow-sm">
              <SparklesIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">
                {category} {isEn ? 'in' : 'en'} {city}
              </span>
              {rating && Number(rating) > 0 && (
                <span className="inline-flex items-center gap-0.5 pl-1.5 ml-1 border-l border-white/20 text-amber-300">
                  <StarIcon className="w-3 h-3" />
                  {Number(rating).toFixed(1)}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => openLightboxAt(activeIndex, 'carousel')}
              aria-label="Ver en pantalla completa"
              className="pointer-events-auto p-2 rounded-full bg-slate-950/65 hover:bg-slate-900 text-white backdrop-blur-md border border-white/15 transition-all hover:scale-105 shadow-sm"
            >
              <ArrowsPointingOutIcon className="w-4 h-4" />
            </button>
          </div>

          {/* Controles Anterior / Siguiente */}
          {total > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                aria-label="Foto anterior"
                className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-lg backdrop-blur-md flex items-center justify-center transition-all duration-200 sm:opacity-90 sm:group-hover:opacity-100 hover:scale-105 active:scale-95"
              >
                <ChevronLeftIcon className="w-5 h-5 stroke-[2.2]" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                aria-label="Foto siguiente"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-lg backdrop-blur-md flex items-center justify-center transition-all duration-200 sm:opacity-90 sm:group-hover:opacity-100 hover:scale-105 active:scale-95"
              >
                <ChevronRightIcon className="w-5 h-5 stroke-[2.2]" />
              </button>
            </>
          )}

          {/* Pie del Hero: Contador + Botón Ver todas las fotos */}
          <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-950/70 backdrop-blur-md border border-white/15 text-white text-xs font-bold">
              <CameraIcon className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {activeIndex + 1} / {total}
              </span>
            </div>

            <button
              type="button"
              onClick={() => openLightboxAt(activeIndex, total > 4 ? 'grid' : 'carousel')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/95 hover:bg-white text-slate-900 text-xs font-extrabold shadow-md transition-all hover:scale-[1.02] active:scale-95"
            >
              <Squares2X2Icon className="w-4 h-4 text-emerald-600" />
              <span>{isEn ? `Show all (${total})` : `Ver todas (${total})`}</span>
            </button>
          </div>
        </div>
      </div>

      {/* TIRA DE MINIATURAS INTERACTIVA (Muestra TODAS las fotos en móvil y escritorio) */}
      {total > 1 && (
        <div className="relative">
          <div className="flex items-center gap-2 overflow-x-auto py-1.5 px-0.5 scroll-smooth">
            {safeImages.map((img, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={img.id || idx}
                  ref={(el) => {
                    thumbRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  onDoubleClick={() => openLightboxAt(idx, 'carousel')}
                  aria-label={`Ver foto ${idx + 1} de ${total}`}
                  aria-current={isCurrent ? 'true' : undefined}
                  className={`relative shrink-0 w-20 h-14 sm:w-24 sm:h-16 rounded-xl overflow-hidden transition-all duration-200 focus:outline-none ${
                    isCurrent
                      ? 'ring-2 ring-emerald-500 ring-offset-2 opacity-100 scale-[1.03] shadow-md'
                      : 'opacity-65 hover:opacity-100 border border-slate-200'
                  }`}
                >
                  <Image
                    src={img.url}
                    alt={`${title} miniatura ${idx + 1}`}
                    fill
                    sizes="96px"
                    className="object-cover"
                    unoptimized
                  />
                  {isCurrent && (
                    <span className="absolute bottom-1 right-1 bg-emerald-600 text-white text-[9px] font-extrabold px-1.5 py-0.2 rounded-md shadow">
                      {idx + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* LIGHTBOX CINE A PANTALLA COMPLETA (Carrusel + Mosaico + CTA de Conversión) */}
      {isLightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? `Full gallery of ${title}` : `Galería completa de ${title}`}
          className="fixed inset-0 z-[120] bg-slate-950/95 backdrop-blur-xl flex flex-col text-white animate-in fade-in duration-200"
        >
          {/* Barra Superior del Lightbox */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/10 shrink-0">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                {title}
              </h3>
              <div className="flex items-center gap-2 text-[11px] text-slate-300">
                <span>
                  {isEn
                    ? `Photo ${activeIndex + 1} of ${total}`
                    : `Foto ${activeIndex + 1} de ${total}`}
                </span>
                {pricePerNight && pricePerNight > 0 && (
                  <>
                    <span className="text-white/30">•</span>
                    <span className="text-emerald-300 font-bold">
                      {formatPrice(pricePerNight)} {isEn ? '/ night' : '/ noche'}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Cambiar entre vista Carrusel y vista Mosaico */}
              <button
                type="button"
                onClick={() => {
                  setIsZoomed(false);
                  setLightboxMode((m) => (m === 'carousel' ? 'grid' : 'carousel'));
                }}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <Squares2X2Icon className="w-4 h-4 text-emerald-300" />
                <span className="hidden sm:inline">
                  {lightboxMode === 'carousel'
                    ? isEn
                      ? 'Grid view'
                      : 'Ver mosaico'
                    : isEn
                      ? 'Carousel view'
                      : 'Ver carrusel'}
                </span>
              </button>

              {lightboxMode === 'carousel' && (
                <button
                  type="button"
                  onClick={() => setIsZoomed((z) => !z)}
                  aria-label={
                    isZoomed
                      ? isEn
                        ? 'Zoom out'
                        : 'Alejar imagen'
                      : isEn
                        ? 'Zoom in'
                        : 'Acercar imagen'
                  }
                  className="hidden sm:inline-flex p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors"
                >
                  {isZoomed ? (
                    <MagnifyingGlassMinusIcon className="w-4 h-4" />
                  ) : (
                    <MagnifyingGlassPlusIcon className="w-4 h-4" />
                  )}
                </button>
              )}

              {/* CTA directo de reserva para convertir el momento de máximo interés */}
              <button
                type="button"
                onClick={handleReserveFromLightbox}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold shadow-lg shadow-emerald-500/20 transition-all"
              >
                {isEn ? 'Book' : 'Reservar'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsLightboxOpen(false);
                  setIsZoomed(false);
                }}
                aria-label={isEn ? 'Close gallery' : 'Cerrar galería'}
                className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/80 border border-white/15 text-white transition-colors"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Cuerpo del Lightbox */}
          {lightboxMode === 'carousel' ? (
            <>
              <div
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                className="relative flex-1 flex items-center justify-center overflow-hidden px-3 sm:px-16 py-4"
              >
                {total > 1 && (
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Foto anterior"
                    className="absolute left-3 sm:left-6 z-20 w-11 h-11 rounded-full bg-white/15 hover:bg-white text-white hover:text-slate-900 border border-white/20 backdrop-blur-md flex items-center justify-center transition-all hover:scale-105"
                  >
                    <ChevronLeftIcon className="w-6 h-6" />
                  </button>
                )}

                <div className="w-full h-full flex items-center justify-center overflow-auto">
                  <Image
                    key={`lb-${safeImages[activeIndex].id || activeIndex}`}
                    src={safeImages[activeIndex].url}
                    alt={`${title} - Foto ${activeIndex + 1} de ${total}`}
                    width={1400}
                    height={900}
                    onClick={() => setIsZoomed((z) => !z)}
                    className={`rounded-2xl shadow-2xl transition-transform duration-300 select-none w-auto h-auto ${
                      isZoomed
                        ? 'scale-150 cursor-zoom-out max-h-[72vh] object-contain'
                        : 'max-h-[72vh] max-w-full object-contain cursor-zoom-in'
                    }`}
                    unoptimized
                  />
                </div>

                {total > 1 && (
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Foto siguiente"
                    className="absolute right-3 sm:right-6 z-20 w-11 h-11 rounded-full bg-white/15 hover:bg-white text-white hover:text-slate-900 border border-white/20 backdrop-blur-md flex items-center justify-center transition-all hover:scale-105"
                  >
                    <ChevronRightIcon className="w-6 h-6" />
                  </button>
                )}
              </div>

              {/* Tira de miniaturas inferior del Lightbox */}
              {total > 1 && (
                <div className="px-4 sm:px-6 py-3 border-t border-white/10 bg-slate-950/80 shrink-0">
                  <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto py-1">
                    {safeImages.map((img, idx) => {
                      const isCurrent = idx === activeIndex;
                      return (
                        <button
                          key={`lb-thumb-${img.id || idx}`}
                          ref={(el) => {
                            lightboxThumbRefs.current[idx] = el;
                          }}
                          type="button"
                          onClick={() => {
                            setIsZoomed(false);
                            setActiveIndex(idx);
                          }}
                          className={`relative shrink-0 w-16 h-12 sm:w-20 sm:h-14 rounded-lg overflow-hidden transition-all ${
                            isCurrent
                              ? 'ring-2 ring-emerald-400 opacity-100 scale-105'
                              : 'opacity-45 hover:opacity-90'
                          }`}
                        >
                          <Image
                            src={img.url}
                            alt={`Miniatura ${idx + 1}`}
                            fill
                            sizes="80px"
                            className="object-cover"
                            unoptimized
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Modo Mosaico completo (todas las fotografías en cuadrícula editorial) */
            <div className="flex-1 overflow-y-auto p-4 sm:p-8">
              <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {safeImages.map((img, idx) => (
                  <button
                    key={`grid-${img.id || idx}`}
                    type="button"
                    onClick={() => {
                      setActiveIndex(idx);
                      setLightboxMode('carousel');
                    }}
                    className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-slate-900 border border-white/10 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  >
                    <Image
                      src={img.url}
                      alt={`${title} - Foto ${idx + 1}`}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                      unoptimized
                    />
                    <span className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-full bg-slate-950/75 text-white text-[11px] font-bold backdrop-blur-sm">
                      {idx === 0
                        ? isEn
                          ? 'Cover · 1'
                          : 'Portada · 1'
                        : isEn
                          ? `Photo ${idx + 1}`
                          : `Foto ${idx + 1}`}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
