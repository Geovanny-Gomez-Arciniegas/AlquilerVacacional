'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useCurrency } from '@/app/ui/currency-context';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  XMarkIcon,
  Bars3Icon,
  StarIcon,
} from '@heroicons/react/24/outline';
import { StarIcon as StarSolidIcon } from '@heroicons/react/24/solid';

interface SortableImageGridProps {
  images: string[];
  onChange: (nextImages: string[]) => void;
  onRemove: (index: number) => void;
  accent?: 'emerald' | 'rose';
}

export default function SortableImageGrid({
  images,
  onChange,
  onRemove,
  accent = 'emerald',
}: SortableImageGridProps) {
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const { locale } = useCurrency();
  const isEn = locale === 'en';

  if (images.length === 0) return null;

  const moveImage = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= images.length ||
      toIndex >= images.length
    ) {
      return;
    }

    const updated = [...images];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);
    onChange(updated);
  };

  const handleSetPrimary = (index: number) => {
    if (index === 0) return;
    moveImage(index, 0);
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', String(index));
    } catch {
      // Algunos navegadores restringen setData en contextos específicos
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, dropIndex: number) => {
    e.preventDefault();
    let sourceIndex = draggedIndex;
    if (sourceIndex === null) {
      const raw = e.dataTransfer.getData('text/plain');
      const parsed = Number.parseInt(raw, 10);
      if (Number.isInteger(parsed)) {
        sourceIndex = parsed;
      }
    }

    if (sourceIndex !== null && sourceIndex !== dropIndex) {
      moveImage(sourceIndex, dropIndex);
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const badgePrimaryClass =
    accent === 'rose'
      ? 'bg-rose-600 text-white'
      : 'bg-emerald-600 text-white';

  const hoverPrimaryClass =
    accent === 'rose'
      ? 'hover:bg-rose-600'
      : 'hover:bg-emerald-600';

  const dropRingClass =
    accent === 'rose'
      ? 'ring-2 ring-rose-500 border-rose-400 scale-[1.02]'
      : 'ring-2 ring-emerald-500 border-emerald-400 scale-[1.02]';

  return (
    <div className="space-y-2.5 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] uppercase font-bold text-slate-500">
          {isEn ? `Carousel photos (${images.length})` : `Fotos del carrusel (${images.length})`}
        </p>
        {images.length > 1 && (
          <p className="text-[10px] font-medium text-slate-400">
            {isEn
              ? 'Drag or use ← → to reorder what guests see first'
              : 'Arrastra o usa ← → para cambiar el orden que verá el huésped'}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {images.map((url, idx) => {
          const isDragging = draggedIndex === idx;
          const isDropTarget = dragOverIndex === idx && draggedIndex !== null && draggedIndex !== idx;

          return (
            <div
              key={`${url}-${idx}`}
              draggable={images.length > 1}
              onDragStart={(e) => handleDragStart(e, idx)}
              onDragOver={(e) => handleDragOver(e, idx)}
              onDragLeave={() => {
                if (dragOverIndex === idx) setDragOverIndex(null);
              }}
              onDrop={(e) => handleDrop(e, idx)}
              onDragEnd={handleDragEnd}
              className={`relative aspect-video bg-slate-100 rounded-xl overflow-hidden group border transition-all duration-150 select-none ${
                images.length > 1 ? 'cursor-grab active:cursor-grabbing' : ''
              } ${
                isDropTarget
                  ? dropRingClass
                  : 'border-slate-200 hover:border-slate-300'
              } ${isDragging ? 'opacity-45 scale-95' : 'opacity-100'}`}
            >
              <Image
                src={url}
                alt={`Foto ${idx + 1}`}
                fill
                sizes="(max-width: 640px) 50vw, 200px"
                draggable={false}
                className="object-cover pointer-events-none"
                unoptimized
              />

              {/* Gradientes sutiles superior e inferior para legibilidad de controles */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-slate-950/60 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-11 bg-gradient-to-t from-slate-950/75 via-slate-950/35 to-transparent" />

              {/* Encabezado superior: posición / portada y botón eliminar */}
              <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1">
                {idx === 0 ? (
                  <span
                    className={`inline-flex items-center gap-1 ${badgePrimaryClass} text-[9px] font-extrabold px-2 py-0.5 rounded-md shadow-sm`}
                  >
                    <StarSolidIcon className="w-2.5 h-2.5 shrink-0" />
                    <span>{isEn ? '#1 Cover' : '#1 Portada'}</span>
                  </span>
                ) : (
                  <div className="flex items-center gap-1">
                    <span className="bg-slate-950/75 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-md backdrop-blur-sm">
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSetPrimary(idx);
                      }}
                      title={isEn ? 'Set as cover photo' : 'Mover al inicio como portada'}
                      className={`inline-flex items-center gap-0.5 bg-slate-950/70 ${hoverPrimaryClass} text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md backdrop-blur-sm transition-colors`}
                    >
                      <StarIcon className="w-2.5 h-2.5 shrink-0" />
                      <span className="hidden sm:inline">{isEn ? 'Cover' : 'Portada'}</span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(idx);
                  }}
                  title={isEn ? 'Remove photo' : 'Eliminar foto'}
                  aria-label={isEn ? `Remove photo ${idx + 1}` : `Eliminar foto ${idx + 1}`}
                  className="bg-slate-950/70 hover:bg-rose-600 text-white p-1 rounded-full backdrop-blur-sm transition-colors"
                >
                  <XMarkIcon className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Barra inferior: indicador de arrastre y botones táctiles ← → */}
              {images.length > 1 && (
                <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1">
                  <span
                    title={isEn ? 'Drag to reorder' : 'Arrastra para reordenar'}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-950/60 text-white/90 text-[9px] font-semibold backdrop-blur-sm"
                  >
                    <Bars3Icon className="w-3 h-3" />
                    <span className="hidden sm:inline">{isEn ? 'Move' : 'Mover'}</span>
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        moveImage(idx, idx - 1);
                      }}
                      title="Mover a la izquierda"
                      aria-label={`Mover foto ${idx + 1} a la izquierda`}
                      className="p-1 rounded-md bg-white/90 hover:bg-white text-slate-800 shadow-sm disabled:opacity-35 disabled:cursor-not-allowed transition-all active:scale-95"
                    >
                      <ChevronLeftIcon className="w-3.5 h-3.5 stroke-[2.5]" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === images.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        moveImage(idx, idx + 1);
                      }}
                      title="Mover a la derecha"
                      aria-label={`Mover foto ${idx + 1} a la derecha`}
                      className="p-1 rounded-md bg-white/90 hover:bg-white text-slate-800 shadow-sm disabled:opacity-35 disabled:cursor-not-allowed transition-all active:scale-95"
                    >
                      <ChevronRightIcon className="w-3.5 h-3.5 stroke-[2.5]" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
