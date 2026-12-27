'use client';

import { useState, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  BanknotesIcon,
  ChartPieIcon,
  CalendarDaysIcon,
  MagnifyingGlassIcon,
  SparklesIcon,
  DocumentDuplicateIcon,
  LinkIcon,
  ChatBubbleLeftRightIcon,
  EyeIcon,
  EyeSlashIcon,
  DocumentTextIcon,
  GlobeAltIcon,
} from '@heroicons/react/24/outline';
import { StarIcon as StarSolidIcon } from '@heroicons/react/24/solid';
import {
  createProperty,
  updateProperty,
  deleteProperty,
  simulateBooking,
  togglePropertyPublish,
} from '@/app/lib/actions';
import { compressAndConvertToWebP } from '@/app/lib/image-optimizer';
import { ArrowUpTrayIcon } from '@heroicons/react/24/outline';
import SortableImageGrid from '@/app/ui/sortable-image-grid';
import GuestCountInput from '@/app/ui/guest-count-input';
import {
  BedroomCountInput,
  BathroomCountInput,
  PricePerNightInput,
} from '@/app/ui/positive-number-combobox';
import PricingManagerModal from './pricing-manager-modal';
import LocationPicker from '@/app/ui/map/location-picker';
import AmenitiesSelector from '@/app/ui/amenities/amenities-selector';
import { normalizeAmenityList } from '@/app/lib/amenities';
import BedsSelector from '@/app/ui/beds/beds-selector';
import { normalizeBedsConfig } from '@/app/lib/beds';
import {
  ALL_COLOMBIA_DESTINATIONS,
  COLOMBIA_TOURISTIC_DESTINATIONS,
} from '@/app/lib/colombia-destinations';

const CATEGORIES = ['Cabaña', 'Casa', 'Apartamento', 'Finca', 'Habitación'] as const;

const DEFAULT_IMAGES: Record<string, string> = {
  'Cabaña': 'https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?auto=format&fit=crop&w=800&q=80',
  'Casa': 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
  'Apartamento': 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
  'Finca': 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80',
  'Habitación': 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80',
};

// Types corresponding to the DB
export type HostProperty = {
  id: string;
  title: string;
  title_en?: string | null;
  city: string;
  country: string;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  category: string;
  price_per_night: number;
  cleaning_fee?: number;
  max_guests: number;
  bedrooms: number;
  bathrooms: number;
  amenities: string[];
  beds_config?: Record<string, number> | null;
  rating: number;
  is_published?: boolean;
  description: string;
  description_en?: string | null;
  image_url?: string;
  inventory_unit_id?: string | null;
  inventory_unit_name?: string | null;
  shared_versions_count?: number;
};


export type HostStats = {
  totalGrossEarnings: number;
  totalPlatformFees: number;
  totalEarnings: number;
  occupancyRate: number;
  averageRating: number;
  totalBookings: number;
  bookingsList: Array<{
    id: string;
    property_id: string;
    guest_id: string;
    property_title: string;
    guest_name: string;
    start_date: string;
    end_date: string;
    total_price: number;
    cleaning_fee: number;
    platform_fee: number;
    host_payout: number;
    status: string;
  }>;
};

export default function DashboardClient({
  properties,
  stats,
  hostId,
}: {
  properties: HostProperty[];
  stats: HostStats;
  hostId: string;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'properties' | 'bookings'>('properties');
  const [openingChatBookingId, setOpeningChatBookingId] = useState<string | null>(null);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [isPending, startTransition] = useTransition();

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<HostProperty | null>(null);
  const [pricingProperty, setPricingProperty] = useState<HostProperty | null>(null);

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
  const [saveError, setSaveError] = useState('');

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
  const [formIsPublished, setFormIsPublished] = useState(true);
  const [creatingVersionFrom, setCreatingVersionFrom] = useState<HostProperty | null>(null);
  const [calendarLinkMode, setCalendarLinkMode] = useState<'independent' | 'link_property'>('independent');
  const [linkToPropertyId, setLinkToPropertyId] = useState('');

  const handleOpenCreate = () => {
    setEditingProperty(null);
    setCreatingVersionFrom(null);
    setSaveError('');
    setFormName('');
    setFormNameEn('');
    setFormCategory('Cabaña');
    setFormDescription('');
    setFormDescriptionEn('');
    setFormLocation('Santa Marta');
    setFormAddress('');
    setFormLatitude(null);
    setFormLongitude(null);
    setFormPrice(250000);
    setFormCleaningFee(0);
    setFormCapacity(4);
    setFormBedrooms(2);
    setFormBathrooms(1);
    setFormImage('');
    setUploadedImages([]);
    setUseDefaultImage(true);
    setFormAmenities(['wifi', 'aire_acondicionado']);
    setFormBedsConfig({});
    setCalendarLinkMode('independent');
    setLinkToPropertyId('');
    setFormIsPublished(false);
    setIsModalOpen(true);
  };

  const handleCreateVersion = async (property: HostProperty) => {
    setEditingProperty(null);
    setCreatingVersionFrom(property);
    setSaveError('');
    setUploadError('');
    setFormName(`${property.title} — Plan Especial`);
    setFormNameEn(property.title_en ? `${property.title_en} — Special Plan` : '');
    setFormCategory((property.category as typeof CATEGORIES[number]) || 'Cabaña');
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
    setCalendarLinkMode('link_property');
    setLinkToPropertyId(property.id);
    setFormIsPublished(false);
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
            .map((i) => i.url);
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

  const handleOpenEdit = async (property: HostProperty) => {
    setEditingProperty(property);
    setCreatingVersionFrom(null);
    setSaveError('');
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

    const siblingMatch = property.inventory_unit_id
      ? properties.find(
          (p) => p.id !== property.id && p.inventory_unit_id === property.inventory_unit_id
        )
      : undefined;

    if (siblingMatch) {
      setCalendarLinkMode('link_property');
      setLinkToPropertyId(siblingMatch.id);
    } else {
      setCalendarLinkMode('independent');
      setLinkToPropertyId('');
    }

    setFormIsPublished(property.is_published !== false);
    setIsModalOpen(true);

    // Cargar galería completa de imágenes para esta propiedad en su orden guardado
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

        // Intentar compresión WebP en el navegador; si falla, subir archivo original
        try {
          fileToUpload = await compressAndConvertToWebP(file);
        } catch (compressionErr) {
          console.warn(`Compresión WebP omitida para "${file.name}":`, compressionErr);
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
          console.error(`Error al subir ${file.name}:`, singleUploadErr);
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
      console.error('Error general en subida:', err);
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
    if (confirm('¿Estás seguro de que deseas eliminar este alojamiento?')) {
      startTransition(async () => {
        await deleteProperty(id);
      });
    }
  };

  const handleTogglePublish = (property: HostProperty) => {
    const currentlyPublished = property.is_published !== false;
    startTransition(async () => {
      try {
        await togglePropertyPublish(property.id, !currentlyPublished);
      } catch (err: any) {
        alert(err?.message || 'No se pudo cambiar el estado de publicación.');
      }
    });
  };

  const submitPropertyWithPublishState = async (
    publishTarget: boolean,
    formEl?: HTMLFormElement | null
  ) => {
    if (formEl && !formEl.reportValidity()) {
      return;
    }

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
    formData.append('isPublished', publishTarget ? 'true' : 'false');
    if (!useDefaultImage && formImage) {
      formData.append('image', formImage);
    }

    // Agregar imágenes subidas
    uploadedImages.forEach(url => formData.append('imageUrls', url));
    formAmenities.forEach(a => formData.append('amenities', a));
    formData.append('bedsConfig', JSON.stringify(formBedsConfig));

    // Vinculación a calendario maestro compartido
    if (calendarLinkMode === 'link_property' && linkToPropertyId) {
      formData.append('calendarLinkMode', 'link_property');
      formData.append('linkToPropertyId', linkToPropertyId);
    } else if (editingProperty) {
      // Si el alojamiento solo tiene 1 versión (su propia unidad iCal sin hermanos), conservar su unidad iCal al editar
      const hasSharedSiblings = (editingProperty.shared_versions_count || 1) > 1;
      formData.append('calendarLinkMode', hasSharedSiblings ? 'independent' : 'keep');
    } else {
      formData.append('calendarLinkMode', 'independent');
    }

    setSaveError('');
    startTransition(async () => {
      try {
        if (editingProperty) {
          await updateProperty(editingProperty.id, formData);
        } else {
          await createProperty(formData, hostId);
        }
        setIsModalOpen(false);
        setCreatingVersionFrom(null);
      } catch (err: any) {
        setSaveError(err?.message || 'No se pudo guardar el alojamiento. Inténtalo de nuevo.');
      }
    });
  };

  const handleSaveProperty = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await submitPropertyWithPublishState(true);
  };

  const handleSimulateBookingClick = () => {
    startTransition(async () => {
      await simulateBooking(hostId);
    });
  };

  const handleMessageGuest = async (booking: HostStats['bookingsList'][number]) => {
    if (!booking.property_id || !booking.guest_id || openingChatBookingId) return;
    setOpeningChatBookingId(booking.id);
    try {
      const res = await fetch('/api/messages/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: booking.property_id,
          guestId: booking.guest_id,
          bookingId: booking.id,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.conversationId) {
        router.push(`/mensajes?c=${data.conversationId}`);
      } else {
        router.push('/mensajes');
      }
    } catch {
      router.push('/mensajes');
    } finally {
      setOpeningChatBookingId(null);
    }
  };

  const filteredProperties = properties.filter((p) => {
    const matchesCategory = selectedCategoryFilter === 'todos' || p.category === selectedCategoryFilter;
    const matchesSearch =
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.city.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const formatPrice = (val: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
    }).format(val);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('es-CO', { timeZone: 'UTC' });
  };

  return (
    <div className={`space-y-8 animate-in fade-in duration-300 ${isPending ? 'opacity-70 pointer-events-none' : ''}`}>
      {/* Sección Hero / Título */}
      <div className="bg-slate-900 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden border border-slate-800 shadow-md">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-emerald-400">
              <SparklesIcon className="w-4 h-4 shrink-0" />
              <span>Gestión de Alojamientos</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              ¡Hola, Anfitrión!
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 font-light max-w-xl">
              Aquí puedes crear, editar y organizar tus cabañas, apartamentos y casas vacacionales. Además, simula reservas para ver tus ganancias acumuladas.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/mensajes"
              className="px-4 py-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-extrabold text-xs tracking-wide uppercase rounded-xl shadow-sm transition-all flex items-center gap-2"
            >
              <ChatBubbleLeftRightIcon className="w-4 h-4 text-emerald-400 shrink-0" />
              Mensajes
            </Link>
            <button
              onClick={handleOpenCreate}
              className="px-5 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-xs tracking-wide uppercase rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
            >
              <PlusIcon className="w-4 h-4 stroke-[3] shrink-0" />
              Crear Alojamiento
            </button>
          </div>
        </div>
      </div>

      {/* Grid de Estadísticas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 rounded-2xl text-emerald-600 flex items-center justify-center shrink-0">
            <BanknotesIcon className="w-6 h-6 shrink-0" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">Ingresos Netos (90%)</p>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-800 mt-0.5 truncate">
              {formatPrice(stats.totalEarnings)}
            </h3>
            <p className="text-[10px] text-slate-400 truncate mt-0.5">
              Comisión EcoBooking (10%): {formatPrice(stats.totalPlatformFees)}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-sky-50 rounded-2xl text-sky-600 flex items-center justify-center shrink-0">
            <ChartPieIcon className="w-6 h-6 shrink-0" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">Ocupación Est.</p>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-800 mt-0.5 truncate">
              {stats.occupancyRate}%
            </h3>
          </div>
        </div>

        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-amber-50 rounded-2xl text-amber-400 flex items-center justify-center shrink-0">
            <StarSolidIcon className="w-6 h-6 shrink-0" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">Calificación</p>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-800 mt-0.5 truncate">
              {stats.averageRating.toFixed(2)}
            </h3>
          </div>
        </div>

        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-purple-50 rounded-2xl text-purple-600 flex items-center justify-center shrink-0">
            <CalendarDaysIcon className="w-6 h-6 shrink-0" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">Total Reservas</p>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-800 mt-0.5 truncate">
              {stats.totalBookings}
            </h3>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-6">
        <button
          onClick={() => setActiveTab('properties')}
          className={`pb-3 text-sm font-extrabold transition-all border-b-2 tracking-wide uppercase ${activeTab === 'properties' ? 'border-emerald-500 text-emerald-600' : 'border-transparent text-slate-400'
            }`}
        >
          Mis Alojamientos ({properties.length})
        </button>
        <button
          onClick={() => setActiveTab('bookings')}
          className={`pb-3 text-sm font-extrabold transition-all border-b-2 tracking-wide uppercase ${activeTab === 'bookings' ? 'border-emerald-500 text-emerald-600' : 'border-transparent text-slate-400'
            }`}
        >
          Reservas ({stats.bookingsList.length})
        </button>
      </div>

      {/* Content */}
      {activeTab === 'properties' ? (
        <div className="space-y-6">
          <div className="bg-white border border-slate-100 p-4 rounded-2xl flex flex-col md:flex-row gap-4 justify-between">
            <div className="relative flex-1 flex items-center">
              <MagnifyingGlassIcon className="absolute left-3 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Buscar por nombre o ciudad..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-none focus:border-emerald-300"
              />
            </div>
            <div className="flex items-center gap-2 overflow-x-auto py-1 scrollbar-none">
              <button
                onClick={() => setSelectedCategoryFilter('todos')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${selectedCategoryFilter === 'todos' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-500'
                  }`}
              >
                Todos
              </button>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${selectedCategoryFilter === cat ? 'bg-emerald-50 text-emerald-700' : 'text-slate-500'
                    }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {filteredProperties.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProperties.map((property) => (
                <div key={property.id} className="bg-white rounded-3xl overflow-hidden border border-slate-100 flex flex-col justify-between">
                  <div>
                    <div className="relative aspect-[16/10] bg-slate-100">
                      {property.image_url && (
                        <Image
                          src={property.image_url}
                          alt={property.title}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          className="object-cover"
                          unoptimized
                        />
                      )}
                      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full shadow-sm">
                          {property.category}
                        </span>
                        {property.is_published === false ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-800 bg-amber-100/95 border border-amber-300 px-2.5 py-0.5 rounded-full shadow-sm backdrop-blur-sm">
                            <DocumentTextIcon className="w-3 h-3 shrink-0" />
                            Borrador
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-800 bg-white/95 border border-emerald-200 px-2.5 py-0.5 rounded-full shadow-sm backdrop-blur-sm">
                            <GlobeAltIcon className="w-3 h-3 shrink-0 text-emerald-600" />
                            Publicado
                          </span>
                        )}
                      </div>
                      {(property.shared_versions_count || 1) > 1 && (
                        <span
                          title={`Calendario compartido: ${property.inventory_unit_name || 'Unidad física'}`}
                          className="absolute top-3 right-3 inline-flex items-center gap-1 text-[10px] font-extrabold text-indigo-700 bg-indigo-50/95 border border-indigo-200 px-2.5 py-0.5 rounded-full shadow-sm backdrop-blur-sm"
                        >
                          <LinkIcon className="w-3 h-3 shrink-0" />
                          <span>{property.shared_versions_count} versiones · 1 calendario</span>
                        </span>
                      )}
                    </div>
                    <div className="p-5 space-y-2">
                      <h3 className="text-sm font-extrabold text-slate-800 line-clamp-1">{property.title}</h3>
                      <p className="text-xs text-slate-400 font-medium">📍 {property.city}</p>
                      <p className="text-[10px] text-slate-400 mt-2">
                        👥 Max {property.max_guests} • 🛏️ {property.bedrooms} hab • 🚿 {property.bathrooms} bañ
                      </p>
                    </div>
                  </div>
                  <div className="p-5 border-t border-slate-50 bg-slate-50/50 flex items-center justify-between">
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400">Precio / Noche</span>
                      <div className="text-sm font-extrabold text-slate-800">{formatPrice(property.price_per_night)}</div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {property.is_published === false ? (
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(property)}
                          title="Publicar alojamiento para que los huéspedes puedan verlo y reservar"
                          className="px-2.5 py-2 border border-emerald-500 bg-emerald-500 hover:bg-emerald-600 rounded-lg text-white transition-colors flex items-center gap-1 text-[11px] font-extrabold shadow-sm"
                        >
                          <GlobeAltIcon className="w-4 h-4 shrink-0" />
                          <span>Publicar</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(property)}
                          title="Ocultar del público y pasar a borrador"
                          className="p-2 border border-amber-200 bg-amber-50/70 rounded-lg text-amber-700 hover:bg-amber-100 transition-colors"
                        >
                          <EyeSlashIcon className="w-4 h-4" />
                        </button>
                      )}
                      <Link
                        href={`/alojamientos/${property.id}`}
                        target="_blank"
                        title={property.is_published === false ? 'Vista previa del borrador' : 'Ver publicación'}
                        className="p-2 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors"
                      >
                        <EyeIcon className="w-4 h-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleCreateVersion(property)}
                        title="Crear otra presentación de este alojamiento compartiendo el mismo calendario"
                        className="px-2.5 py-2 border border-indigo-200 bg-indigo-50/70 rounded-lg text-indigo-700 hover:bg-indigo-100 transition-colors flex items-center gap-1 text-[11px] font-bold"
                      >
                        <DocumentDuplicateIcon className="w-4 h-4 shrink-0" />
                        <span>Crear versión</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPricingProperty(property)}
                        title="Tarifas por fecha, calendario compartido y sincronización Airbnb/Booking"
                        className="px-2.5 py-2 border border-emerald-200 bg-emerald-50/70 rounded-lg text-emerald-700 hover:bg-emerald-100 transition-colors flex items-center gap-1 text-[11px] font-bold"
                      >
                        <CalendarDaysIcon className="w-4 h-4 shrink-0" />
                        <span>Tarifas / Sync</span>
                      </button>
                      <button onClick={() => handleOpenEdit(property)} title="Editar alojamiento" className="p-2 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-100">
                        <PencilSquareIcon className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(property.id)} title="Eliminar alojamiento" className="p-2 border border-rose-100 rounded-lg text-rose-500 hover:bg-rose-50">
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
      ) : (
        <div className="space-y-6">
          <div className="bg-emerald-50/50 border border-emerald-100 rounded-3xl p-6 flex flex-col md:flex-row justify-between items-center gap-6">
            <div>
              <h3 className="text-sm font-extrabold text-emerald-800 uppercase">Simulador de Reservas</h3>
              <p className="text-xs text-emerald-600">Genera una reserva aleatoria en la base de datos.</p>
            </div>
            <button
              onClick={handleSimulateBookingClick}
              disabled={properties.length === 0}
              className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold uppercase transition-all flex items-center"
            >
              🚀 Simular Reserva
            </button>
          </div>
          <div className="bg-white border border-slate-100 rounded-3xl overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 text-[10px] text-slate-400 font-bold uppercase border-b border-slate-100">
                  <th className="p-4">Huésped</th>
                  <th className="p-4">Propiedad</th>
                  <th className="p-4">Fechas</th>
                  <th className="p-4">Total Huésped</th>
                  <th className="p-4">Comisión (10%)</th>
                  <th className="p-4">Neto Anfitrión</th>
                  <th className="p-4">Estado</th>
                  <th className="p-4 text-right">Comunicación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-xs">
                {stats.bookingsList.map((b) => (
                  <tr key={b.id}>
                    <td className="p-4 font-bold">{b.guest_name}</td>
                    <td className="p-4">{b.property_title}</td>
                    <td className="p-4 whitespace-nowrap">{formatDate(b.start_date)} - {formatDate(b.end_date)}</td>
                    <td className="p-4 font-semibold text-slate-700 whitespace-nowrap">{formatPrice(b.total_price)}</td>
                    <td className="p-4 font-semibold text-rose-600 whitespace-nowrap">-{formatPrice(b.platform_fee)}</td>
                    <td className="p-4 font-extrabold text-emerald-700 whitespace-nowrap">{formatPrice(b.host_payout)}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-[9px] font-bold uppercase border ${b.status === 'confirmed' ? 'bg-emerald-50 border-emerald-100 text-emerald-700' :
                        b.status === 'pending' ? 'bg-sky-50 border-sky-100 text-sky-700' :
                          'bg-amber-50 border-amber-100 text-amber-700'
                        }`}>
                        {b.status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleMessageGuest(b)}
                        disabled={openingChatBookingId === b.id || !b.property_id || !b.guest_id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-emerald-600 disabled:opacity-45 text-white text-[11px] font-bold transition-colors"
                      >
                        <ChatBubbleLeftRightIcon className="w-3.5 h-3.5" />
                        <span>{openingChatBookingId === b.id ? 'Abriendo...' : 'Chat'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center">
              <h3 className="text-base font-extrabold">
                {editingProperty
                  ? 'Editar Alojamiento'
                  : creatingVersionFrom
                    ? 'Crear Nueva Versión (Calendario Compartido)'
                    : 'Nuevo Alojamiento'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <form onSubmit={handleSaveProperty} className="overflow-y-auto p-6 space-y-6">
              {creatingVersionFrom && (
                <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-extrabold text-indigo-800">
                    <LinkIcon className="w-4 h-4 shrink-0" />
                    <span>Nueva presentación vinculada a &ldquo;{creatingVersionFrom.title}&rdquo;</span>
                  </div>
                  <p className="text-[11px] text-indigo-700 leading-relaxed">
                    Copiamos las fotos, mapa y ubicación automáticamente. Cambia el título, el orden de la portada, los extras y el precio: <strong>ambas versiones compartirán 1 solo calendario</strong> (y la misma sincronización Airbnb/Booking) para evitar dobles reservas.
                  </p>
                </div>
              )}

              {saveError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  {saveError}
                </div>
              )}
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-600">Nombre *</label>
                <input required value={formName} onChange={e => setFormName(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs" />

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-bold text-slate-500">
                      Título en inglés (EN — se traduce automáticamente si se deja vacío)
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoTranslate}
                      disabled={isTranslating || (!formName.trim() && !formDescription.trim())}
                      className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      {isTranslating ? 'Traduciendo...' : 'Traducir con Google'}
                    </button>
                  </div>
                  <input
                    value={formNameEn}
                    onChange={e => setFormNameEn(e.target.value)}
                    placeholder="Ej: Oceanfront Suite with Private Jacuzzi..."
                    className="mt-1 w-full px-3 py-2 border rounded-xl text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600">Categoría *</label>
                    <select value={formCategory} onChange={e => setFormCategory(e.target.value as any)} className="w-full px-3 py-2 border rounded-xl text-xs">
                      {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600">Ciudad / Pueblo *</label>
                    <select
                      required
                      value={formLocation}
                      onChange={e => setFormLocation(e.target.value)}
                      className="w-full px-3 py-2 bg-white border rounded-xl text-xs"
                    >
                      <option value="">-- Selecciona un destino --</option>
                      {formLocation && !ALL_COLOMBIA_DESTINATIONS.includes(formLocation) && (
                        <option value={formLocation}>{formLocation} (actual)</option>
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

                <label className="block text-xs font-bold text-slate-600">Descripción *</label>
                <textarea required rows={3} value={formDescription} onChange={e => setFormDescription(e.target.value)} className="w-full px-3 py-2 border rounded-xl text-xs" />

                <div>
                  <label className="block text-xs font-bold text-slate-500">
                    Descripción en inglés (EN — se traduce automáticamente si se deja vacía)
                  </label>
                  <textarea
                    rows={3}
                    value={formDescriptionEn}
                    onChange={e => setFormDescriptionEn(e.target.value)}
                    placeholder="Si la dejas vacía, se traducirá automáticamente al guardar..."
                    className="mt-1 w-full px-3 py-2 border rounded-xl text-xs"
                  />
                </div>

                <LocationPicker
                  key={editingProperty?.id || 'new-property-map'}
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
                    <label className="block text-xs font-bold text-slate-600 mb-1">Precio / Noche *</label>
                    <PricePerNightInput value={formPrice} onChange={setFormPrice} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Tarifa de aseo (pago único por estadía)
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
                      placeholder="0 (Aseo incluido en la tarifa)"
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      Déjalo en 0 para mostrar &ldquo;Servicio de aseo: Incluido&rdquo;.
                    </p>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 text-[11px] text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>Cobro limpio al huésped:</strong> sin cargos de servicio extra. La <strong>Comisión EcoBooking (10%)</strong> se descuenta al anfitrión sobre hospedaje + aseo.
                  </span>
                  <span className="font-extrabold text-emerald-800 shrink-0">
                    Neto 1 noche: {formatPrice(Math.round((formPrice + formCleaningFee) * 0.9))}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Huéspedes *</label>
                    <GuestCountInput value={formCapacity} onChange={setFormCapacity} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Habitaciones *</label>
                    <BedroomCountInput value={formBedrooms} onChange={setFormBedrooms} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Baños *</label>
                    <BathroomCountInput value={formBathrooms} onChange={setFormBathrooms} />
                  </div>
                </div>
              </div>

              {/* Sección de Imágenes (Subida Real + Opciones) */}
              <div className="space-y-3">
                <label className="block text-xs font-bold text-slate-700">Imágenes del Alojamiento</label>

                {/* Zona de Subida Directa */}
                <div className="border-2 border-dashed border-slate-200 hover:border-emerald-500/50 rounded-2xl p-4 bg-slate-50/50 text-center transition-colors">
                  <input
                    type="file"
                    id="file-upload"
                    multiple
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <label htmlFor="file-upload" className="cursor-pointer flex flex-col items-center justify-center space-y-2">
                    <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center">
                      <ArrowUpTrayIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-800 hover:underline">Haz clic para subir fotos reales</span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">Se optimizan y convierten a WebP automáticamente</span>
                    </div>
                  </label>
                </div>

                {isUploading && (
                  <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl flex items-center gap-2 text-xs font-semibold text-emerald-800">
                    <div className="w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                    <span>Optimizando y subiendo imágenes...</span>
                  </div>
                )}

                {uploadError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-rose-700">
                    {uploadError}
                  </div>
                )}

                {/* Vista previa y ordenamiento de imágenes subidas */}
                <SortableImageGrid
                  images={uploadedImages}
                  onChange={setUploadedImages}
                  onRemove={handleRemoveImage}
                  accent="emerald"
                />

                {/* Opciones Secundarias (Predeterminada o URL) */}
                <div className="pt-2 border-t border-slate-100">
                  <div className="flex gap-4 mb-2">
                    <label className="text-xs flex items-center gap-1.5 font-medium text-slate-600 cursor-pointer">
                      <input type="radio" checked={useDefaultImage} onChange={() => setUseDefaultImage(true)} /> Usar imagen predeterminada
                    </label>
                    <label className="text-xs flex items-center gap-1.5 font-medium text-slate-600 cursor-pointer">
                      <input type="radio" checked={!useDefaultImage && uploadedImages.length === 0} onChange={() => setUseDefaultImage(false)} /> URL Externa
                    </label>
                  </div>
                  {!useDefaultImage && uploadedImages.length === 0 && (
                    <input value={formImage} onChange={e => setFormImage(e.target.value)} placeholder="https://..." className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs" />
                  )}
                </div>
              </div>

              {/* Vinculación de Calendario Compartido */}
              {properties.filter((p) => p.id !== editingProperty?.id).length > 0 && (
                <div className="p-4 rounded-2xl border border-indigo-100 bg-indigo-50/40 space-y-3">
                  <div className="flex items-center gap-1.5">
                    <LinkIcon className="w-4 h-4 text-indigo-600 shrink-0" />
                    <label className="text-xs font-extrabold text-slate-800">
                      Calendario de Disponibilidad Compartido
                    </label>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Si este anuncio es otra presentación del mismo inmueble físico (ej. Plan Romántico, Todo Incluido), vincúlalo para compartir 1 solo calendario de reservas y bloqueos manteniendo tarifas independientes.
                  </p>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="radio"
                        name="calendarLinkMode"
                        checked={calendarLinkMode === 'independent'}
                        onChange={() => {
                          setCalendarLinkMode('independent');
                          setLinkToPropertyId('');
                        }}
                      />
                      <span>Calendario independiente</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-indigo-800 cursor-pointer">
                      <input
                        type="radio"
                        name="calendarLinkMode"
                        checked={calendarLinkMode === 'link_property'}
                        onChange={() => {
                          setCalendarLinkMode('link_property');
                          if (!linkToPropertyId) {
                            const firstOther = properties.find((p) => p.id !== editingProperty?.id);
                            if (firstOther) setLinkToPropertyId(firstOther.id);
                          }
                        }}
                      />
                      <span>Compartir calendario con otro alojamiento</span>
                    </label>
                  </div>

                  {calendarLinkMode === 'link_property' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Selecciona el alojamiento con el que compartirá calendario:
                      </label>
                      <select
                        required
                        value={linkToPropertyId}
                        onChange={(e) => setLinkToPropertyId(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-indigo-200 rounded-xl text-xs font-semibold text-slate-800"
                      >
                        <option value="">-- Seleccionar alojamiento --</option>
                        {properties
                          .filter((p) => p.id !== editingProperty?.id)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title} ({p.city})
                              {(p.shared_versions_count || 1) > 1
                                ? ` · Ya comparte calendario (${p.shared_versions_count} versiones)`
                                : ''}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              <BedsSelector
                value={formBedsConfig}
                onChange={setFormBedsConfig}
              />

              <AmenitiesSelector
                selected={formAmenities}
                onChange={setFormAmenities}
                accent="emerald"
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
                <div className="flex items-center gap-2 text-[11px]">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold ${
                      formIsPublished
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {formIsPublished ? (
                      <>
                        <GlobeAltIcon className="w-3.5 h-3.5" />
                        <span>Publicado</span>
                      </>
                    ) : (
                      <>
                        <DocumentTextIcon className="w-3.5 h-3.5" />
                        <span>En borrador (solo visible para ti)</span>
                      </>
                    )}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={(e) =>
                      submitPropertyWithPublishState(false, e.currentTarget.form)
                    }
                    className="px-4 py-2.5 border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-xl text-xs font-extrabold transition-colors inline-flex items-center gap-1.5"
                  >
                    <DocumentTextIcon className="w-4 h-4" />
                    <span>{isPending ? 'Guardando...' : 'Guardar borrador'}</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-extrabold uppercase inline-flex items-center gap-1.5 shadow-sm transition-colors"
                  >
                    <GlobeAltIcon className="w-4 h-4" />
                    <span>
                      {isPending
                        ? 'Guardando...'
                        : editingProperty && formIsPublished
                          ? 'Guardar cambios'
                          : 'Publicar alojamiento'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Tarifas Dinámicas y Calendario */}
      {pricingProperty && (
        <PricingManagerModal
          propertyId={pricingProperty.id}
          propertyTitle={pricingProperty.title}
          isOpen={Boolean(pricingProperty)}
          onClose={() => setPricingProperty(null)}
        />
      )}
    </div>
  );
}
