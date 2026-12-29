import { cache } from 'react';
import type { Metadata } from 'next';
import {
  fetchPropertyById,
  fetchPropertyReviews,
  fetchPropertyPricingBundle,
  fetchUserReviewEligibility,
} from '@/app/lib/data';
import {
  buildPropertyLocationTitle,
  buildSocialDescription,
  titleContainsCity,
  toAbsoluteUrl,
} from '@/app/lib/site-url';
import { Locale, getLocalizedPropertyText, translateCategoryLabel } from '@/app/lib/i18n';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { auth } from '@/auth';
import BookingWidget from '@/app/alojamientos/[id]/booking-widget';
import ReviewsSection from '@/app/alojamientos/[id]/reviews-section';
import PropertyGallery from '@/app/alojamientos/[id]/property-gallery';
import ContactHostButton from '@/app/alojamientos/[id]/contact-host-button';
import PropertyShareActions from '@/app/alojamientos/[id]/property-share-actions';
import {
  StarIcon,
  MapPinIcon,
  ChevronLeftIcon,
  PhoneIcon,
} from '@heroicons/react/24/solid';
import PropertyMap from '@/app/ui/map/property-map';
import PropertyAmenities from '@/app/ui/amenities/property-amenities';
import PropertyBeds from '@/app/ui/beds/property-beds';
import BedIcon from '@/app/ui/beds/bed-icon';
import { getActiveBedItems } from '@/app/lib/beds';
import { buildWhatsAppUrl, formatPhoneDisplay } from '@/app/lib/phone';

export const getCachedProperty = cache(async (id: string) => fetchPropertyById(id));

export async function buildPropertyMetadata(
  id: string,
  locale: Locale
): Promise<Metadata> {
  const property = await getCachedProperty(id);
  const isEn = locale === 'en';

  if (!property || property.is_published === false) {
    return {
      title: isEn ? 'Property not found' : 'Alojamiento no encontrado',
      description: isEn
        ? 'The vacation rental you are looking for is not available on EcoBooking.'
        : 'El alojamiento que buscas no está disponible en EcoBooking.',
      robots: { index: false, follow: false },
    };
  }

  const esPath = `/alojamientos/${property.id}`;
  const enPath = `/en/alojamientos/${property.id}`;
  const canonicalUrl = toAbsoluteUrl(isEn ? enPath : esPath);
  const categoryLabel = translateCategoryLabel(property.category, locale);
  const { title: localizedTitle, description: localizedDescription } =
    getLocalizedPropertyText(property, locale);
  const hasEnglishDescription = Boolean(property.description_en?.trim());

  const pageTitle = buildPropertyLocationTitle(localizedTitle, property.city, {
    country: property.country,
    includeCountryWhenInternational: true,
  });
  const fallbackDescription = isEn
    ? `${categoryLabel} in ${property.city}, ${property.country} · Up to ${property.max_guests} guests, ${property.bedrooms} ${property.bedrooms === 1 ? 'bedroom' : 'bedrooms'} & ${property.bathrooms} ${property.bathrooms === 1 ? 'bath' : 'baths'}.`
    : `${property.category} en ${property.city}, ${property.country} · Hasta ${property.max_guests} huéspedes, ${property.bedrooms} ${property.bedrooms === 1 ? 'habitación' : 'habitaciones'} y ${property.bathrooms} ${property.bathrooms === 1 ? 'baño' : 'baños'}.`;

  const seoDescription = isEn
    ? buildSocialDescription(
        hasEnglishDescription
          ? localizedDescription
          : `${categoryLabel} in ${property.city}, ${property.country}. ${localizedDescription}`,
        fallbackDescription,
        165
      )
    : buildSocialDescription(localizedDescription, fallbackDescription, 165);

  const promoWhatsappFormatted = property.host_public_whatsapp
    ? formatPhoneDisplay(property.host_public_whatsapp)
    : '';

  const socialShareTitle = promoWhatsappFormatted
    ? `${buildSocialDescription(pageTitle, localizedTitle, 44)} · WhatsApp ${promoWhatsappFormatted}`
    : pageTitle;

  const socialShareDescription = promoWhatsappFormatted
    ? buildSocialDescription(
        `📲 WhatsApp ${promoWhatsappFormatted} · ${seoDescription}`,
        `📲 WhatsApp ${promoWhatsappFormatted} · ${fallbackDescription}`,
        180
      )
    : seoDescription;

  const primaryImage =
    property.images?.find((img) => img.is_primary) || property.images?.[0];
  const hasPrimaryImage = Boolean(primaryImage?.url);
  const ogImageUrl = hasPrimaryImage
    ? toAbsoluteUrl(String(primaryImage!.url))
    : toAbsoluteUrl('/og-ecobooking.jpg');

  const ogImageDescriptor = hasPrimaryImage
    ? {
        url: ogImageUrl,
        alt: buildPropertyLocationTitle(localizedTitle, property.city, {
          separator: ' — ',
          country: property.country,
          includeCountryWhenInternational: true,
        }),
      }
    : {
        url: ogImageUrl,
        width: 1200,
        height: 630,
        alt: 'EcoBooking Santa Marta — Vacation Rentals',
        type: 'image/jpeg',
      };

  return {
    title: pageTitle,
    description: seoDescription,
    alternates: {
      canonical: canonicalUrl,
      languages: {
        'es-CO': toAbsoluteUrl(esPath),
        'en-US': toAbsoluteUrl(enPath),
        'x-default': toAbsoluteUrl(esPath),
      },
    },
    openGraph: {
      type: 'website',
      locale: isEn ? 'en_US' : 'es_CO',
      siteName: 'EcoBooking',
      url: canonicalUrl,
      title: socialShareTitle,
      description: socialShareDescription,
      images: [ogImageDescriptor],
    },
    twitter: {
      card: 'summary_large_image',
      title: socialShareTitle,
      description: socialShareDescription,
      images: [ogImageUrl],
    },
  };
}

export default async function PropertyDetailView({
  id,
  locale,
}: {
  id: string;
  locale: Locale;
}) {
  const session = await auth();
  const isLoggedIn = !!session?.user;
  const sessionUserId = (session?.user as { id?: string } | undefined)?.id ?? null;
  const isEn = locale === 'en';

  const [property, reviews, pricingBundle, reviewEligibility] = await Promise.all([
    getCachedProperty(id),
    fetchPropertyReviews(id),
    fetchPropertyPricingBundle(id),
    fetchUserReviewEligibility(id, sessionUserId),
  ]);

  if (!property) {
    notFound();
  }

  const sessionUser = session?.user as { id?: string; role?: string } | undefined;
  const isDraft = property.is_published === false;
  const isOwnerOrAdmin = Boolean(
    sessionUser &&
      (sessionUser.role === 'admin' ||
        (sessionUser.id && String(sessionUser.id) === String(property.host_id)))
  );

  if (isDraft && !isOwnerOrAdmin) {
    notFound();
  }

  const publicPricingBundle = pricingBundle
    ? {
        ...pricingBundle,
        hostId: undefined,
        icalToken: null,
        externalCalendars: [],
        bookedRanges: pricingBundle.bookedRanges.map((r) => ({
          start_date: r.start_date,
          end_date: r.end_date,
        })),
      }
    : null;

  const galleryImages = (property.images || []).map((img) => ({
    id: String(img.id),
    url: String(img.url),
    is_primary: Boolean(img.is_primary),
  }));

  const { title: localizedTitle, description: localizedDescription } =
    getLocalizedPropertyText(property, locale);
  const activeBeds = getActiveBedItems(property.beds_config, locale);
  const canonicalUrl = toAbsoluteUrl(
    isEn ? `/en/alojamientos/${property.id}` : `/alojamientos/${property.id}`
  );
  const promoWhatsappFormatted = property.host_public_whatsapp
    ? formatPhoneDisplay(property.host_public_whatsapp)
    : '';
  const hasCityInTitle = titleContainsCity(localizedTitle, property.city);
  const directWhatsappHref = property.host_public_whatsapp
    ? buildWhatsAppUrl(
        property.host_public_whatsapp,
        isEn
          ? `Hi! I'm interested in "${localizedTitle}"${hasCityInTitle ? '' : ` in ${property.city}`}: ${canonicalUrl}`
          : `¡Hola! Me interesa el alojamiento "${localizedTitle}"${hasCityInTitle ? '' : ` en ${property.city}`}: ${canonicalUrl}`
      )
    : '';

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-8 animate-in fade-in duration-500">
      {/* Banner de vista previa si está en borrador */}
      {isDraft && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm">
            <strong className="font-extrabold">
              {isEn ? 'Draft preview:' : 'Vista previa de borrador:'}
            </strong>{' '}
            {isEn
              ? 'This listing is not published yet and is hidden from public search.'
              : 'Este alojamiento aún no está publicado y no aparece en las búsquedas públicas. Cuando esté listo, publícalo desde tu panel.'}
          </div>
          <Link
            href="/host"
            className="px-4 py-2 rounded-xl bg-amber-900 hover:bg-amber-950 text-white text-xs font-extrabold whitespace-nowrap shrink-0 text-center transition-colors"
          >
            {isEn ? 'Go to Host Panel' : 'Ir a Mis Alojamientos'}
          </Link>
        </div>
      )}

      {/* Botón Volver y Acciones de Compartir */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={isEn ? '/en' : '/'}
          className="inline-flex items-center text-sm font-semibold text-emerald-600 hover:text-emerald-700 transition-colors"
        >
          <ChevronLeftIcon className="w-4 h-4 mr-1" />
          {isEn ? 'Back to home' : 'Volver a inicio'}
        </Link>

        <PropertyShareActions
          title={localizedTitle}
          city={property.city}
          canonicalUrl={canonicalUrl}
          publicWhatsapp={property.host_public_whatsapp}
          isEn={isEn}
        />
      </div>

      {/* Título y Header */}
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
          {localizedTitle}
        </h1>
        <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-slate-600 dark:text-slate-300">
          {property.rating && (
            <div className="flex items-center gap-1">
              <StarIcon className="w-5 h-5 text-amber-500" />
              <span className="text-slate-800 dark:text-slate-100 font-bold">
                {Number(property.rating).toFixed(1)}
              </span>
            </div>
          )}
          <span className="text-slate-300 dark:text-slate-600">•</span>
          <div className="flex items-center gap-1">
            <MapPinIcon className="w-4 h-4 text-emerald-500" />
            <span className="underline decoration-slate-300 dark:decoration-slate-600 hover:decoration-slate-400 cursor-pointer">
              {property.city}, {property.country}
            </span>
          </div>
          <span className="text-slate-300 dark:text-slate-600">•</span>
          <span className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-transparent dark:border-emerald-800/60 px-2 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider">
            {translateCategoryLabel(property.category, locale)}
          </span>
        </div>
      </div>

      {/* Galería y Carrusel */}
      <PropertyGallery
        images={galleryImages}
        title={localizedTitle}
        city={property.city}
        category={translateCategoryLabel(property.category, locale)}
        rating={Number(property.rating) || undefined}
        pricePerNight={Number(property.price_per_night) || undefined}
      />

      {/* Contenido principal y Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 pt-6">
        {/* Columna Izquierda (Detalles) */}
        <div className="lg:col-span-2 space-y-8">
          {/* Info del anfitrión y capacidad */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 leading-snug">
                {isEn
                  ? `Entire place hosted by ${property.host_name}`
                  : `Alojamiento entero anfitrión: ${property.host_name}`}
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-slate-500 dark:text-slate-400 text-sm">
                <span>
                  {property.max_guests} {isEn ? 'guests' : 'huéspedes'}
                </span>
                <span>•</span>
                <span>
                  {property.bedrooms}{' '}
                  {isEn
                    ? property.bedrooms === 1
                      ? 'bedroom'
                      : 'bedrooms'
                    : property.bedrooms === 1
                      ? 'habitación'
                      : 'habitaciones'}
                </span>
                <span>•</span>
                <span>
                  {property.bathrooms}{' '}
                  {isEn
                    ? property.bathrooms === 1
                      ? 'bath'
                      : 'baths'
                    : property.bathrooms === 1
                      ? 'baño'
                      : 'baños'}
                </span>
                {activeBeds.map((bed) => (
                  <span key={bed.id} className="inline-flex items-center gap-1.5">
                    <span>•</span>
                    <BedIcon
                      kind={bed.iconKind}
                      className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                    />
                    <span className="text-slate-700 dark:text-slate-200 font-medium">
                      {bed.label}
                    </span>
                  </span>
                ))}
              </div>
              {property.host_bio && (
                <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xl">
                  {property.host_bio}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {directWhatsappHref && promoWhatsappFormatted && (
                <a
                  href={directWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm transition-colors whitespace-nowrap"
                >
                  <PhoneIcon className="w-4 h-4 shrink-0" />
                  <span>WhatsApp {promoWhatsappFormatted}</span>
                </a>
              )}
              <ContactHostButton
                propertyId={property.id}
                propertyTitle={localizedTitle}
                hostName={property.host_name || (isEn ? 'Host' : 'Anfitrión')}
                isLoggedIn={isLoggedIn}
                isOwnProperty={Boolean(
                  (session?.user as any)?.id &&
                    String((session?.user as any).id) === String(property.host_id)
                )}
              />
              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-emerald-100 dark:bg-emerald-950/70 ring-2 ring-emerald-200/70 dark:ring-emerald-800/60 rounded-full flex items-center justify-center text-emerald-700 dark:text-emerald-300 font-black text-xl shadow-inner shrink-0">
                {property.host_name ? property.host_name.charAt(0).toUpperCase() : 'H'}
              </div>
            </div>
          </div>

          {/* Descripción */}
          <div className="space-y-4 pb-6 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
              {isEn ? 'About this space' : 'Acerca de este espacio'}
            </h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {localizedDescription}
            </p>
          </div>

          {/* Distribución de camas (solo muestra tipos con >= 1) */}
          <PropertyBeds bedsConfig={property.beds_config} locale={locale} />

          {/* Comodidades */}
          <PropertyAmenities amenities={property.amenities || []} />

          {/* Mapa Interactivo de Ubicación */}
          <PropertyMap
            title={localizedTitle}
            city={property.city}
            propertyId={property.id}
            address={property.address}
            latitude={
              property.latitude !== null && property.latitude !== undefined
                ? Number(property.latitude)
                : null
            }
            longitude={
              property.longitude !== null && property.longitude !== undefined
                ? Number(property.longitude)
                : null
            }
          />
        </div>

        {/* Columna Derecha (Sidebar Pegajoso / Booking) */}
        <div className="relative">
          <div className="sticky top-24">
            <BookingWidget
              propertyId={property.id}
              pricePerNight={Number(property.price_per_night)}
              maxGuests={property.max_guests}
              isLoggedIn={isLoggedIn}
              pricingBundle={publicPricingBundle}
            />
          </div>
        </div>
      </div>

      {/* Sección de Reseñas */}
      <ReviewsSection
        propertyId={property.id}
        reviews={reviews}
        currentRating={property.rating}
        eligibility={reviewEligibility}
        locale={locale}
      />
    </div>
  );
}
