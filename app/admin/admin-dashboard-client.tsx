'use client';

import { useState, useTransition } from 'react';
import Image from 'next/image';
import {
  PencilSquareIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  ShieldCheckIcon,
  DocumentTextIcon,
  GlobeAltIcon,
} from '@heroicons/react/24/outline';
import {
  updateProperty,
  deleteProperty,
  togglePropertyPublish,
  triggerIndexNowSync,
} from '@/app/lib/actions';
import { HostProperty } from '@/app/host/dashboard-client';
import { compressAndConvertToWebP } from '@/app/lib/image-optimizer';
import { ArrowUpTrayIcon } from '@heroicons/react/24/outline';
import SortableImageGrid from '@/app/ui/sortable-image-grid';
import GuestCountInput from '@/app/ui/guest-count-input';
import {
  BedroomCountInput,
  BathroomCountInput,
  PricePerNightInput,
} from '@/app/ui/positive-number-combobox';
import LocationPicker from '@/app/ui/map/location-picker';
import AmenitiesSelector from '@/app/ui/amenities/amenities-selector';
import { normalizeAmenityList } from '@/app/lib/amenities';
import BedsSelector from '@/app/ui/beds/beds-selector';
import { normalizeBedsConfig } from '@/app/lib/beds';
import { useCurrency } from '@/app/ui/currency-context';
import { translateCategoryLabel } from '@/app/lib/i18n';
import {
  ALL_COLOMBIA_DESTINATIONS,
  COLOMBIA_TOURISTIC_DESTINATIONS,
} from '@/app/lib/colombia-destinations';

const CATEGORIES = ['Cabaña', 'Casa', 'Apartamento', 'Finca', 'Habitación'] as const;

export type AdminProperty = HostProperty & {
  host_id: string;
  host_name?: string;
};

export default function AdminDashboardClient({
  properties,
}: {
  properties: AdminProperty[];
}) {
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [isPending, startTransition] = useTransition();
  const { locale } = useCurrency();
  const isEn = locale === 'en';

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<AdminProperty | null>(null);

  // Form State
  const [formName, setFormName] = useState('');
  const [formNameEn, setFormNameEn] = useState('');
  const [formCategory, setFormCategory] = useState<typeof CATEGORIES[number]>('Cabaña');
  const [formDescription, setFormDescription] = useState('');
  const [formDescriptionEn, setFormDescriptionEn] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formLatitude, setFormLatitude] = useState<number | null>(null);
  const [formLongitude, setFormLongitude] = useState<number | null>(null);
  const [formPrice, setFormPrice] = useState(250000);
  const [formCleaningFee, setFormCleaningFee] = useState(0);
  const [formCapacity, setFormCapacity] = useState(4);
  const [formBedrooms, setFormBedrooms] = useState(2);
  const [formBathrooms, setFormBathrooms] = useState(1);
  const [formImage, setFormImage] = useState('');
  const [useDefaultImage, setUseDefaultImage] = useState(true);
  const [formAmenities, setFormAmenities] = useState<string[]>(['wifi', 'aire_acondicionado']);
  const [formBedsConfig, setFormBedsConfig] = useState<Record<string, number>>({});

  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [isSyncingIndexNow, setIsSyncingIndexNow] = useState(false);

  const handleAutoTranslate = async () => {
    if (!formName.trim() && !formDescription.trim()) return;
    setIsTranslating(true);
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formName,
          description: formDescription,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { titleEn?: string; descriptionEn?: string };
      if (data.titleEn) setFormNameEn(data.titleEn);
      if (data.descriptionEn) setFormDescriptionEn(data.descriptionEn);
    } finally {
      setIsTranslating(false);
    }
  };
  const [indexNowFeedback, setIndexNowFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  const handleIndexNowSync = async () => {
    setIsSyncingIndexNow(true);
    setIndexNowFeedback(null);
    try {
      const result = await triggerIndexNowSync();
      if (result.skipped) {
        setIndexNowFeedback({
          type: 'info',
          message: result.reason || 'Sincronización omitida en este entorno.',
        });
      } else if (result.ok) {
        setIndexNowFeedback({
          type: 'success',
          message: `${result.submitted} URLs enviadas a IndexNow (Bing, DuckDuckGo, Yahoo).`,
        });
      } else {
        setIndexNowFeedback({
          type: 'error',
          message: result.reason || 'No se pudo completar el envío a IndexNow.',
        });
      }
    } catch (error: any) {
      setIndexNowFeedback({
        type: 'error',
        message: error?.message || 'Error al sincronizar IndexNow.',
      });
    } finally {
      setIsSyncingIndexNow(false);
    }
  };

  const handleOpenEdit = async (property: AdminProperty) => {
    setEditingProperty(property);
    setFormName(property.title);
    setFormNameEn(property.title_en || '');
    setFormCategory(property.category as typeof CATEGORIES[number] || 'Cabaña');
    setFormDescription(property.description);
    setFormDescriptionEn(property.description_en || '');
    setFormLocation(property.city);
    setFormAddress(property.address || '');
    setFormLatitude(
      property.latitude !== null && property.latitude !== undefined ? Number(property.latitude) : null
    );
    setFormLongitude(
      property.longitude !== null && property.longitude !== undefined ? Number(property.longitude) : null
    );
    setFormPrice(property.price_per_night);
    setFormCleaningFee(Math.max(0, Number(property.cleaning_fee) || 0));
    setFormCapacity(property.max_guests);
    setFormBedrooms(property.bedrooms);
    setFormBathrooms(property.bathrooms);
    setFormImage(property.image_url || '');

    setUseDefaultImage(false);
    setUploadedImages([]);
    setFormAmenities(normalizeAmenityList(property.amenities));
    setFormBedsConfig(normalizeBedsConfig(property.beds_config));
    setIsModalOpen(true);

    try {
      const res = await fetch(`/api/properties/${property.id}/images`, { cache: 'no-store' });
      if (res.ok) {
        const images: Array<{ url: string; is_primary: boolean; display_order?: number }> = await res.json();
        if (images.length > 0) {
          const sortedUrls = [...images]
            .sort(
              (a, b) =>
                (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0) ||
                (a.display_order ?? 0) - (b.display_order ?? 0)
            )
            .map(i => i.url);
          setUploadedImages(sortedUrls);
        } else if (property.image_url) {
          setUploadedImages([property.image_url]);
        } else {
          setUseDefaultImage(true);
        }
      } else if (property.image_url) {
        setUploadedImages([property.image_url]);
      } else {
        setUseDefaultImage(true);
      }
    } catch {
      if (property.image_url) {
        setUploadedImages([property.image_url]);
      } else {
        setUseDefaultImage(true);
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadError('');
    setIsUploading(true);
    const newUrls: string[] = [];
    const failedFiles: string[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        let fileToUpload = file;

        try {
          fileToUpload = await compressAndConvertToWebP(file);
        } catch (compressionErr) {
          fileToUpload = file;
        }

        try {
          const uploadFormData = new FormData();
          uploadFormData.append('file', fileToUpload);

          const res = await fetch('/api/upload', {
            method: 'POST',
            body: uploadFormData,
          });

          const data = await res.json().catch(() => null);

          if (!res.ok || !data?.url) {
            throw new Error(data?.error || `Error ${res.status}`);
          }

          newUrls.push(data.url);
        } catch (singleUploadErr: any) {
          failedFiles.push(`${file.name} (${singleUploadErr?.message || 'Error de red'})`);
        }
      }

      if (newUrls.length > 0) {
        setUploadedImages(prev => [...prev, ...newUrls]);
        setUseDefaultImage(false);
      }

      if (failedFiles.length > 0) {
        setUploadError(`No se pudieron subir las siguientes imágenes: ${failedFiles.join(', ')}`);
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Ocurrió un error inesperado al subir las imágenes.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveImage = (index: number) => {
    const updated = uploadedImages.filter((_, i) => i !== index);
    setUploadedImages(updated);
    if (updated.length === 0) {
      setUseDefaultImage(true);
    }
  };

  const handleDelete = (id: string) => {
    // Confirmation before destroying records. This satisfies the Accidental Data Loss Prevention requirements for UI flows.
    const msg = isEn
      ? '⚠️ WARNING: Are you sure you want to permanently delete this property? This action cannot be undone.'
      : '⚠️ ATENCIÓN: ¿Estás seguro de que deseas eliminar este alojamiento permanentemente? Esta acción no se puede deshacer.';
    if (confirm(msg)) {
      startTransition(async () => {
        await deleteProperty(id);
      });
    }
  };

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();

    const formData = new FormData();
    formData.append('title', formName);
    formData.append('titleEn', formNameEn);
    formData.append('description', formDescription);
    formData.append('descriptionEn', formDescriptionEn);
    formData.append('category', formCategory);
    formData.append('location', formLocation);
    if (formAddress.trim()) formData.append('address', formAddress.trim());
    if (formLatitude !== null) formData.append('latitude', formLatitude.toString());
    if (formLongitude !== null) formData.append('longitude', formLongitude.toString());
    formData.append('price', Math.max(1, formPrice).toString());
    formData.append('cleaningFee', Math.max(0, formCleaningFee).toString());
    formData.append('capacity', Math.max(1, formCapacity).toString());
    formData.append('bedrooms', Math.max(1, formBedrooms).toString());
    formData.append('bathrooms', Math.max(1, formBathrooms).toString());
    formData.append('useDefaultImage', useDefaultImage.toString());
    if (!useDefaultImage && formImage) {
      formData.append('image', formImage);
    }

    uploadedImages.forEach(url => formData.append('imageUrls', url));
    formAmenities.forEach(a => formData.append('amenities', a));
    formData.append('bedsConfig', JSON.stringify(formBedsConfig));

    startTransition(async () => {
      if (editingProperty) {
        await updateProperty(editingProperty.id, formData);
      }
      setIsModalOpen(false);
    });
  };

  const filteredProperties = properties.filter((p) => {
    const matchesCategory = selectedCategoryFilter === 'todos' || p.category === selectedCategoryFilter;
    const matchesSearch =
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.host_name?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const formatPrice = (val: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className={`space-y-8 animate-in fade-in duration-300 ${isPending ? 'opacity-70 pointer-events-none' : ''}`}>
      {/* Sección Hero / Título */}
      <div className="bg-slate-900 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden border border-slate-800 shadow-md">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-rose-400">
              <ShieldCheckIcon className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Global Management' : 'Gestión Global'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isEn ? 'All Properties' : 'Todos los Alojamientos'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 font-light max-w-xl">
              {isEn
                ? 'View, edit, and manage every property registered in the platform.'
                : 'Aquí puedes ver, editar y eliminar cualquier alojamiento registrado en el sistema.'}
            </p>
          </div>
          <div className="flex flex-col items-start md:items-end gap-2">
            <button
              type="button"
              onClick={handleIndexNowSync}
              disabled={isSyncingIndexNow}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white transition disabled:opacity-60"
            >
              <GlobeAltIcon className={`w-4 h-4 ${isSyncingIndexNow ? 'animate-spin' : ''}`} />
              <span>
                {isSyncingIndexNow
                  ? isEn
                    ? 'Submitting to IndexNow...'
                    : 'Enviando a IndexNow...'
                  : isEn
                    ? 'Sync IndexNow (Bing)'
                    : 'Sincronizar IndexNow (Bing)'}
              </span>
            </button>
            {indexNowFeedback && (
              <p
                className={`text-xs ${
                  indexNowFeedback.type === 'error'
                    ? 'text-rose-300'
                    : indexNowFeedback.type === 'success'
                      ? 'text-emerald-300'
                      : 'text-slate-300'
                }`}
              >
                {indexNowFeedback.message}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 p-4 rounded-2xl flex flex-col md:flex-row gap-4 justify-between">
          <div className="relative flex-1 flex items-center">
            <MagnifyingGlassIcon className="absolute left-3 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder={
                isEn
                  ? 'Search by title, city, or host...'
                  : 'Buscar por nombre, ciudad o anfitrión...'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-rose-300"
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto py-1 scrollbar-none">
            <button
              onClick={() => setSelectedCategoryFilter('todos')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${selectedCategoryFilter === 'todos' ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300' : 'text-slate-500 dark:text-slate-400'
                }`}
            >
              {isEn ? 'All' : 'Todos'}
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${selectedCategoryFilter === cat ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300' : 'text-slate-500 dark:text-slate-400'
                  }`}
              >
                {translateCategoryLabel(cat, locale)}
              </button>
            ))}
          </div>
        </div>

        {filteredProperties.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredProperties.map((property) => (
              <div key={property.id} className="bg-white dark:bg-slate-800 rounded-3xl overflow-hidden border border-slate-100 dark:border-slate-700 flex flex-col justify-between shadow-sm">
                <div>
                  <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-900">
                    {property.image_url && (
                      <Image
                        src={property.image_url}
                        alt={property.title}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 25vw"
                        className="object-cover"
                        unoptimized
                      />
                    )}
                    <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full shadow-sm">
                        {translateCategoryLabel(property.category, locale)}
                      </span>
                      {property.is_published === false && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-800 bg-amber-100/95 border border-amber-300 px-2.5 py-0.5 rounded-full shadow-sm">
                          <DocumentTextIcon className="w-3 h-3 shrink-0" />
                          {isEn ? 'Draft' : 'Borrador'}
                        </span>
                      )}
                    </div>
                    <span className="absolute bottom-3 left-3 text-[10px] font-bold text-slate-700 bg-white/90 backdrop-blur-sm px-2.5 py-0.5 rounded-full shadow-sm truncate max-w-[80%]">
                      👤 {property.host_name || (isEn ? 'Unknown' : 'Desconocido')}
                    </span>
                  </div>
                  <div className="p-4 space-y-2">
                    <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 line-clamp-1">
                      {isEn && property.title_en?.trim() ? property.title_en : property.title}
                    </h3>
                    <p className="text-xs text-slate-400 font-medium truncate">📍 {property.city}</p>
                    <p className="text-[10px] text-slate-400 mt-2 truncate">
                      👥 Max {property.max_guests} • 🛏️ {property.bedrooms} {isEn ? 'bd' : 'hab'} • 🚿 {property.bathrooms} {isEn ? 'ba' : 'bañ'}
                    </p>
                  </div>
                </div>
                <div className="p-4 border-t border-slate-50 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 flex items-center justify-between">
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-400">
                      {isEn ? 'Price / Night' : 'Precio / Noche'}
                    </span>
                    <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">{formatPrice(property.price_per_night)}</div>
                  </div>
                  <div className="flex gap-2">
                    {property.is_published === false && (
                      <button
                        type="button"
                        onClick={() =>
                          startTransition(async () => {
                            await togglePropertyPublish(property.id, true);
                          })
                        }
                        title={isEn ? 'Publish property' : 'Publicar alojamiento'}
                        className="px-2.5 py-2 border border-emerald-500 bg-emerald-500 hover:bg-emerald-600 rounded-lg text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                      >
                        <GlobeAltIcon className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Publish' : 'Publicar'}</span>
                      </button>
                    )}
                    <button onClick={() => handleOpenEdit(property)} className="p-2 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors">
                      <PencilSquareIcon className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(property.id)} className="p-2 border border-rose-100 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors" title="Eliminar propiedad">
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white border border-slate-100 rounded-3xl p-12 text-center">
            <p className="text-slate-400 text-sm">No se encontraron alojamientos.</p>
          </div>
        )}
      </div>

      {/* Modal Form for Editing */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden border border-transparent dark:border-slate-700">
            <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center">
              <h3 className="text-base font-extrabold">
                {isEn ? 'Edit Property (Admin)' : 'Editar Alojamiento (Admin)'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <form onSubmit={handleSaveProperty} className="overflow-y-auto p-6 space-y-6">
              <div className="bg-rose-50 dark:bg-rose-950/60 border border-rose-100 dark:border-rose-800 p-3 rounded-xl">
                 <p className="text-[10px] font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider">
                   {isEn ? 'Editing Property Owned By:' : 'Modificando Alojamiento de:'}
                 </p>
                 <p className="text-xs text-rose-900 dark:text-rose-100 font-extrabold mt-0.5">{editingProperty?.host_name}</p>
              </div>
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                  {isEn ? 'Title (Spanish) *' : 'Nombre *'}
                </label>
                <input required value={formName} onChange={e => setFormName(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border dark:border-slate-700 rounded-xl text-xs" />

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400">
                      {isEn
                        ? 'English Title (EN — auto-translated if left blank)'
                        : 'Título en inglés (EN — se traduce automáticamente si se deja vacío)'}
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoTranslate}
                      disabled={isTranslating || (!formName.trim() && !formDescription.trim())}
                      className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      {isTranslating
                        ? isEn
                          ? 'Translating...'
                          : 'Traduciendo...'
                        : isEn
                          ? 'Translate with Google'
                          : 'Traducir con Google'}
                    </button>
                  </div>
                  <input
                    value={formNameEn}
                    onChange={e => setFormNameEn(e.target.value)}
                    placeholder="E.g. Oceanfront Suite with Private Jacuzzi..."
                    className="mt-1 w-full px-3 py-2 bg-white dark:bg-slate-900 border dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                      {isEn ? 'Category *' : 'Categoría *'}
                    </label>
                    <select value={formCategory} onChange={e => setFormCategory(e.target.value as any)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border dark:border-slate-700 rounded-xl text-xs">
                      {CATEGORIES.map(c => (
                        <option key={c} value={c}>
                          {translateCategoryLabel(c, locale)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                      {isEn ? 'City / Town *' : 'Ciudad / Pueblo *'}
                    </label>
                    <select
                      required
                      value={formLocation}
                      onChange={e => setFormLocation(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border dark:border-slate-700 rounded-xl text-xs"
                    >
                      <option value="">
                        {isEn ? '-- Select a destination --' : '-- Selecciona un destino --'}
                      </option>
                      {formLocation && !ALL_COLOMBIA_DESTINATIONS.includes(formLocation) && (
                        <option value={formLocation}>
                          {formLocation} ({isEn ? 'current' : 'actual'})
                        </option>
                      )}
                      {COLOMBIA_TOURISTIC_DESTINATIONS.map((group) => (
                        <optgroup key={group.region} label={group.region}>
                          {group.places.map((place) => (
                            <option key={place} value={place}>
                              {place}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                </div>

                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                  {isEn ? 'Description (Spanish) *' : 'Descripción *'}
                </label>
                <textarea required rows={3} value={formDescription} onChange={e => setFormDescription(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-slate-900 border dark:border-slate-700 rounded-xl text-xs" />

                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400">
                    {isEn
                      ? 'English Description (EN — auto-translated if left blank)'
                      : 'Descripción en inglés (EN — se traduce automáticamente si se deja vacía)'}
                  </label>
                  <textarea
                    rows={3}
                    value={formDescriptionEn}
                    onChange={e => setFormDescriptionEn(e.target.value)}
                    placeholder={
                      isEn
                        ? 'If left blank, it will be translated automatically on save...'
                        : 'Si la dejas vacía, se traducirá automáticamente al guardar...'
                    }
                    className="mt-1 w-full px-3 py-2 bg-white dark:bg-slate-900 border dark:border-slate-700 rounded-xl text-xs"
                  />
                </div>

                <LocationPicker
                  key={editingProperty?.id || 'admin-property-map'}
                  latitude={formLatitude}
                  longitude={formLongitude}
                  address={formAddress}
                  city={formLocation}
                  onChange={({ lat, lng }) => {
                    setFormLatitude(lat);
                    setFormLongitude(lng);
                  }}
                  onAddressChange={setFormAddress}
                />
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      {isEn ? 'Price / Night (COP) *' : 'Precio / Noche *'}
                    </label>
                    <PricePerNightInput value={formPrice} onChange={setFormPrice} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      {isEn ? 'Cleaning fee (one-time)' : 'Tarifa de aseo (pago único)'}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formCleaningFee === 0 ? '' : String(formCleaningFee)}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '');
                        setFormCleaningFee(digits ? Number(digits) : 0);
                      }}
                      placeholder={isEn ? '0 (Included)' : '0 (Incluido)'}
                      className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      {isEn ? 'Guests *' : 'Huéspedes *'}
                    </label>
                    <GuestCountInput value={formCapacity} onChange={setFormCapacity} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      {isEn ? 'Bedrooms *' : 'Habitaciones *'}
                    </label>
                    <BedroomCountInput value={formBedrooms} onChange={setFormBedrooms} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      {isEn ? 'Bathrooms *' : 'Baños *'}
                    </label>
                    <BathroomCountInput value={formBathrooms} onChange={setFormBathrooms} />
                  </div>
                </div>
              </div>

              {/* Imágenes */}
              <div className="space-y-3">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Property Photos' : 'Imágenes del Alojamiento'}
                </label>
                <div className="border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-rose-500/50 rounded-2xl p-4 bg-slate-50/50 dark:bg-slate-900/50 text-center transition-colors">
                  <input
                    type="file"
                    id="file-upload-admin"
                    multiple
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <label htmlFor="file-upload-admin" className="cursor-pointer flex flex-col items-center justify-center space-y-2">
                    <div className="w-10 h-10 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center">
                      <ArrowUpTrayIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 hover:underline">
                        {isEn ? 'Click to upload real photos' : 'Haz clic para subir fotos reales'}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        {isEn
                          ? 'Automatically optimized and converted to WebP'
                          : 'Se optimizan y convierten a WebP automáticamente'}
                      </span>
                    </div>
                  </label>
                </div>

                {isUploading && (
                  <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl flex items-center gap-2 text-xs font-semibold text-rose-800">
                    <div className="w-4 h-4 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
                    <span>
                      {isEn ? 'Optimizing and uploading photos...' : 'Optimizando y subiendo imágenes...'}
                    </span>
                  </div>
                )}

                {uploadError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-rose-700">
                    {uploadError}
                  </div>
                )}

                <SortableImageGrid
                  images={uploadedImages}
                  onChange={setUploadedImages}
                  onRemove={handleRemoveImage}
                  accent="rose"
                />

                <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
                  <div className="flex gap-4 mb-2">
                    <label className="text-xs flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input type="radio" checked={useDefaultImage} onChange={() => setUseDefaultImage(true)} />{' '}
                      {isEn ? 'Use default image' : 'Usar predeterminada'}
                    </label>
                    <label className="text-xs flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input type="radio" checked={!useDefaultImage && uploadedImages.length === 0} onChange={() => setUseDefaultImage(false)} />{' '}
                      {isEn ? 'External URL' : 'URL Externa'}
                    </label>
                  </div>
                  {!useDefaultImage && uploadedImages.length === 0 && (
                    <input value={formImage} onChange={e => setFormImage(e.target.value)} placeholder="https://..." className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs" />
                  )}
                </div>
              </div>

              <BedsSelector
                value={formBedsConfig}
                onChange={setFormBedsConfig}
              />

              <AmenitiesSelector
                selected={formAmenities}
                onChange={setFormAmenities}
                accent="rose"
              />

              <div className="flex justify-end gap-3 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 border dark:border-slate-700 rounded-xl text-xs">
                  {isEn ? 'Cancel' : 'Cancelar'}
                </button>
                <button type="submit" disabled={isPending} className="px-5 py-2 bg-rose-500 text-white rounded-xl text-xs font-bold uppercase">
                  {isPending ? (isEn ? 'Saving...' : 'Guardando...') : isEn ? 'Save' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
