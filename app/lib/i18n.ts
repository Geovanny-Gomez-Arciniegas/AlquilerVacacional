import { AmenityCategoryId } from './amenities';

export type Locale = 'es' | 'en';

export function getLocaleFromPathname(pathname: string): Locale {
  if (!pathname) return 'es';
  return pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'es';
}

export const ROUTE_PAIRS: Array<{ es: string; en: string }> = [
  { es: '/', en: '/en' },
  { es: '/Apartamentos', en: '/en/apartments' },
  { es: '/Cabanas', en: '/en/cabins' },
  { es: '/Casas', en: '/en/houses' },
  { es: '/Fincas', en: '/en/fincas' },
  { es: '/Habitaciones', en: '/en/rooms' },
];

export function hasLocalizedRoutePair(pathname: string): boolean {
  const clean = pathname || '/';
  if (clean.startsWith('/alojamientos/') || clean.startsWith('/en/alojamientos/')) {
    return true;
  }
  return ROUTE_PAIRS.some((pair) => pair.es === clean || pair.en === clean);
}

export function getAlternateRoute(pathname: string, targetLocale: Locale): string {
  const clean = pathname || '/';

  // Detalle de alojamiento: /alojamientos/[id] <-> /en/alojamientos/[id]
  if (clean.startsWith('/en/alojamientos/')) {
    const rest = clean.slice('/en'.length);
    return targetLocale === 'en' ? clean : rest;
  }
  if (clean.startsWith('/alojamientos/')) {
    return targetLocale === 'en' ? `/en${clean}` : clean;
  }

  for (const pair of ROUTE_PAIRS) {
    if (clean === pair.es || clean === pair.en) {
      return targetLocale === 'en' ? pair.en : pair.es;
    }
  }

  return targetLocale === 'en' ? '/en' : '/';
}

export function getLocalizedPropertyPath(propertyId: string, locale: Locale): string {
  return locale === 'en'
    ? `/en/alojamientos/${propertyId}`
    : `/alojamientos/${propertyId}`;
}

export function getLocalizedPropertyText(
  property: {
    title: string;
    title_en?: string | null;
    description?: string | null;
    description_en?: string | null;
  },
  locale: Locale
): { title: string; description: string } {
  const isEn = locale === 'en';
  const titleEn = property.title_en?.trim();
  const descriptionEn = property.description_en?.trim();

  return {
    title: isEn && titleEn ? titleEn : property.title,
    description: isEn && descriptionEn ? descriptionEn : property.description || '',
  };
}

export function translateCategoryLabel(category: string, locale: Locale): string {
  if (locale === 'es') return category;
  const map: Record<string, string> = {
    Cabaña: 'Cabin',
    Cabañas: 'Cabins',
    Casa: 'House',
    Casas: 'Houses',
    Apartamento: 'Apartment',
    Apartamentos: 'Apartments',
    Finca: 'Country Estate',
    Fincas: 'Country Estates',
    Habitación: 'Private Room',
    Habitaciones: 'Private Rooms',
  };
  return map[category] || category;
}

export const AMENITY_EN_LABELS: Record<string, { label: string; subtitle?: string }> = {
  secadora_de_pelo: { label: 'Hair dryer' },
  productos_de_limpieza: { label: 'Cleaning products' },
  jabon_corporal: { label: 'Body soap' },
  agua_caliente: { label: 'Hot water' },
  gel_de_ducha: { label: 'Shower gel' },

  lavadora: { label: 'Washer' },
  secadora: { label: 'Dryer' },
  servicios_basicos: {
    label: 'Essentials',
    subtitle: 'Towels, bed sheets, soap, and toilet paper',
  },
  ganchos_ropa: { label: 'Hangers' },
  sabanas: { label: 'Bed linens' },
  almohadas_mantas: { label: 'Extra pillows and blankets' },
  cortinas_opacas: { label: 'Room-darkening shades' },
  plancha: { label: 'Iron' },
  tendedero_ropa: { label: 'Drying rack for clothing' },
  espacio_guardar_ropa: { label: 'Clothing storage' },

  television: { label: 'TV' },

  aire_acondicionado: { label: 'Air conditioning' },
  calefaccion: { label: 'Heating' },

  detector_humo: { label: 'Smoke alarm' },
  detector_monoxido: { label: 'Carbon monoxide alarm' },
  camaras_seguridad_exterior: {
    label: 'Exterior security cameras on property',
    subtitle: 'Monitoring in outdoor areas of the property',
  },
  caja_fuerte: { label: 'Safe' },

  wifi: { label: 'Wifi' },
  zona_trabajo: { label: 'Dedicated workspace' },

  cocina: {
    label: 'Kitchen',
    subtitle: 'Space where guests can cook their own meals',
  },
  refrigerador: { label: 'Refrigerator' },
  microondas: { label: 'Microwave' },
  utensilios_cocinar: {
    label: 'Cooking basics',
    subtitle: 'Pots and pans, oil, salt, and pepper',
  },
  platos_cubiertos: {
    label: 'Dishes and silverware',
    subtitle: 'Bowls, chopsticks, plates, cups, etc.',
  },
  mininevera: { label: 'Mini fridge' },
  congelador: { label: 'Freezer' },
  estufa: { label: 'Stove' },
  horno: { label: 'Oven' },
  hervidor_agua: { label: 'Hot water kettle' },
  cafetera: { label: 'Coffee maker' },
  copas_vino: { label: 'Wine glasses' },
  tostadora: { label: 'Toaster' },
  bandeja_hornear: { label: 'Baking sheet' },
  licuadora: { label: 'Blender' },
  mesa_comedor: { label: 'Dining table' },

  acceso_playa: {
    label: 'Beach access',
    subtitle: 'Guests can enjoy a nearby beach',
  },
  acceso_resort: {
    label: 'Resort access',
    subtitle: 'Guests can use nearby resort facilities',
  },
  vista_mar: { label: 'Ocean view' },
  vista_montana: { label: 'Mountain view' },
  senderismo: { label: 'Hiking trails' },

  mobiliario_exterior: { label: 'Outdoor furniture' },
  elementos_playa: {
    label: 'Beach essentials',
    subtitle: 'Beach towels, umbrella, beach blanket, snorkeling gear',
  },
  tumbonas: { label: 'Sun loungers' },
  zona_fogatas: { label: 'Fire pit' },

  estacionamiento_gratuito: { label: 'Free parking on premises' },
  parqueadero_privado: {
    label: 'Private parking',
    subtitle: 'Dedicated parking space exclusively for guests',
  },
  parqueadero_sujeto_disponibilidad: {
    label: 'Parking subject to availability',
    subtitle: 'Shared spaces subject to availability upon arrival',
  },
  piscina: { label: 'Pool' },
  jacuzzi: { label: 'Hot tub / Jacuzzi' },

  se_permiten_mascotas: {
    label: 'Pets allowed',
    subtitle: 'Assistance animals are always allowed',
  },
  estadias_largas: {
    label: 'Long-term stays allowed',
    subtitle: 'Allow stay for 28 days or more',
  },
  llegada_autonoma: { label: 'Self check-in' },
  cerradura_inteligente: { label: 'Smart lock' },
  desayuno_incluido: { label: 'Breakfast included' },

  limite_huespedes: {
    label: 'Strict nightly guest limit',
    subtitle: 'Only guests included in the reservation are allowed',
  },
  prohibido_fumar: {
    label: 'No smoking',
    subtitle: 'Includes vaping and e-cigarettes',
  },
  horas_silencio: {
    label: 'Quiet hours',
    subtitle: 'Please respect quiet hours at night',
  },
  no_eventos: {
    label: 'No parties or events',
    subtitle: 'Parties and social gatherings are not allowed',
  },

  no_camaras_seguridad: {
    label: 'Security cameras on property',
  },
};

export const AMENITY_CATEGORY_EN_TITLES: Record<AmenityCategoryId, string> = {
  bano: 'Bathroom',
  dormitorio_lavadero: 'Bedroom and laundry',
  entretenimiento: 'Entertainment',
  climatizacion: 'Heating and cooling',
  seguridad: 'Home safety',
  internet_oficina: 'Internet and office',
  cocina_vajilla: 'Kitchen and dining',
  ubicacion: 'Location features',
  exterior: 'Outdoor',
  estacionamiento_instalaciones: 'Parking and facilities',
  servicios: 'Services',
  reglas_casa: 'House rules',
  no_incluidos: 'Not included',
};
