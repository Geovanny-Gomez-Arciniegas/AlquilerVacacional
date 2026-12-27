export type AmenityCategoryId =
  | 'bano'
  | 'dormitorio_lavadero'
  | 'entretenimiento'
  | 'climatizacion'
  | 'seguridad'
  | 'internet_oficina'
  | 'cocina_vajilla'
  | 'ubicacion'
  | 'exterior'
  | 'estacionamiento_instalaciones'
  | 'servicios'
  | 'reglas_casa'
  | 'no_incluidos';

export type AmenityDefinition = {
  id: string;
  label: string;
  subtitle?: string;
  category: AmenityCategoryId;
  featuredPriority?: number;
  isNotIncluded?: boolean;
  mutuallyExclusiveWith?: string;
  aliases?: string[];
};

export type AmenityCategory = {
  id: AmenityCategoryId;
  title: string;
  description?: string;
};

export const AMENITY_CATEGORIES: AmenityCategory[] = [
  { id: 'bano', title: 'Baño' },
  { id: 'dormitorio_lavadero', title: 'Dormitorio y lavadero' },
  { id: 'entretenimiento', title: 'Entretenimiento' },
  { id: 'climatizacion', title: 'Calefacción y refrigeración' },
  { id: 'seguridad', title: 'Seguridad en el hogar' },
  { id: 'internet_oficina', title: 'Internet y oficina' },
  { id: 'cocina_vajilla', title: 'Utensilios y vajilla' },
  { id: 'ubicacion', title: 'Características de la ubicación' },
  { id: 'exterior', title: 'Exterior' },
  { id: 'estacionamiento_instalaciones', title: 'Estacionamiento e instalaciones' },
  { id: 'servicios', title: 'Servicios' },
  {
    id: 'reglas_casa',
    title: 'Reglas de la casa',
    description: 'Normas de convivencia y capacidad definidas por el anfitrión.',
  },
  {
    id: 'no_incluidos',
    title: 'No incluidos',
    description: 'Indica elementos que no están presentes en la propiedad para dar transparencia al huésped.',
  },
];

export const AMENITIES_CATALOG: AmenityDefinition[] = [
  // Baño
  {
    id: 'secadora_de_pelo',
    label: 'Secadora de pelo',
    category: 'bano',
    aliases: ['Secador de pelo'],
  },
  {
    id: 'productos_de_limpieza',
    label: 'Productos de limpieza',
    category: 'bano',
  },
  {
    id: 'jabon_corporal',
    label: 'Jabón corporal',
    category: 'bano',
  },
  {
    id: 'agua_caliente',
    label: 'Agua caliente',
    category: 'bano',
  },
  {
    id: 'gel_de_ducha',
    label: 'Gel de ducha',
    category: 'bano',
  },

  // Dormitorio y lavadero
  {
    id: 'lavadora',
    label: 'Lavadora',
    category: 'dormitorio_lavadero',
    featuredPriority: 10,
  },
  {
    id: 'secadora',
    label: 'Secadora',
    category: 'dormitorio_lavadero',
  },
  {
    id: 'servicios_basicos',
    label: 'Servicios básicos',
    subtitle: 'Toallas, sábanas, jabón y papel higiénico',
    category: 'dormitorio_lavadero',
  },
  {
    id: 'ganchos_ropa',
    label: 'Ganchos para la ropa',
    category: 'dormitorio_lavadero',
  },
  {
    id: 'sabanas',
    label: 'Sábanas',
    category: 'dormitorio_lavadero',
  },
  {
    id: 'almohadas_mantas',
    label: 'Almohadas y mantas adicionales',
    category: 'dormitorio_lavadero',
  },
  {
    id: 'cortinas_opacas',
    label: 'Persianas o cortinas opacas',
    category: 'dormitorio_lavadero',
  },
  {
    id: 'plancha',
    label: 'Plancha',
    category: 'dormitorio_lavadero',
  },
  {
    id: 'tendedero_ropa',
    label: 'Tendedero de ropa',
    category: 'dormitorio_lavadero',
  },
  {
    id: 'espacio_guardar_ropa',
    label: 'Espacio para guardar la ropa',
    category: 'dormitorio_lavadero',
  },

  // Entretenimiento
  {
    id: 'television',
    label: 'Televisión',
    category: 'entretenimiento',
    featuredPriority: 9,
    aliases: ['TV', 'Televisor'],
  },

  // Calefacción y refrigeración
  {
    id: 'aire_acondicionado',
    label: 'Aire acondicionado',
    category: 'climatizacion',
    featuredPriority: 11,
    aliases: ['Aire Acondicionado'],
  },
  {
    id: 'calefaccion',
    label: 'Calefacción',
    category: 'climatizacion',
  },

  // Seguridad en el hogar
  {
    id: 'detector_humo',
    label: 'Detector de humo',
    category: 'seguridad',
  },
  {
    id: 'detector_monoxido',
    label: 'Detector de monóxido de carbono',
    category: 'seguridad',
  },
  {
    id: 'camaras_seguridad_exterior',
    label: 'Cámaras de seguridad en el exterior',
    subtitle: 'Vigilancia en áreas externas de la propiedad',
    category: 'seguridad',
    mutuallyExclusiveWith: 'no_camaras_seguridad',
  },
  {
    id: 'caja_fuerte',
    label: 'Caja fuerte',
    category: 'seguridad',
    aliases: ['Caja de seguridad'],
  },

  // Internet y oficina
  {
    id: 'wifi',
    label: 'Wifi',
    category: 'internet_oficina',
    featuredPriority: 3,
    aliases: ['WiFi', 'Wi-Fi', 'Internet'],
  },
  {
    id: 'zona_trabajo',
    label: 'Zona de trabajo privada en el alojamiento',
    category: 'internet_oficina',
    featuredPriority: 4,
    aliases: ['Zona de trabajo'],
  },

  // Utensilios y vajilla
  {
    id: 'cocina',
    label: 'Cocina',
    subtitle: 'Los huéspedes pueden cocinar en este espacio',
    category: 'cocina_vajilla',
    featuredPriority: 2,
    aliases: ['Cocina equipada'],
  },
  {
    id: 'refrigerador',
    label: 'Refrigerador',
    category: 'cocina_vajilla',
    aliases: ['Nevera'],
  },
  {
    id: 'microondas',
    label: 'Microondas',
    category: 'cocina_vajilla',
  },
  {
    id: 'utensilios_cocinar',
    label: 'Utensilios básicos para cocinar',
    subtitle: 'Ollas y sartenes, aceite, sal y pimienta',
    category: 'cocina_vajilla',
  },
  {
    id: 'platos_cubiertos',
    label: 'Platos y cubiertos',
    subtitle: 'Platos, tazones, tazas, cubiertos y otros utensilios',
    category: 'cocina_vajilla',
  },
  {
    id: 'mininevera',
    label: 'Mininevera',
    category: 'cocina_vajilla',
  },
  {
    id: 'congelador',
    label: 'Congelador',
    category: 'cocina_vajilla',
  },
  {
    id: 'estufa',
    label: 'Estufa / Fogones',
    category: 'cocina_vajilla',
    aliases: ['Estufa'],
  },
  {
    id: 'horno',
    label: 'Horno',
    category: 'cocina_vajilla',
  },
  {
    id: 'hervidor_agua',
    label: 'Hervidor de agua',
    category: 'cocina_vajilla',
  },
  {
    id: 'cafetera',
    label: 'Cafetera',
    category: 'cocina_vajilla',
  },
  {
    id: 'copas_vino',
    label: 'Copas de vino',
    category: 'cocina_vajilla',
  },
  {
    id: 'tostadora',
    label: 'Tostadora',
    category: 'cocina_vajilla',
  },
  {
    id: 'bandeja_hornear',
    label: 'Bandeja para hornear',
    category: 'cocina_vajilla',
  },
  {
    id: 'licuadora',
    label: 'Licuadora',
    category: 'cocina_vajilla',
  },
  {
    id: 'mesa_comedor',
    label: 'Mesa del comedor',
    category: 'cocina_vajilla',
  },

  // Características de la ubicación
  {
    id: 'acceso_playa',
    label: 'Acceso a la playa',
    subtitle: 'Los huéspedes pueden disfrutar de una playa cercana',
    category: 'ubicacion',
    featuredPriority: 1,
    aliases: ['Frente a la playa'],
  },
  {
    id: 'acceso_resort',
    label: 'Acceso al complejo turístico',
    subtitle: 'Los huéspedes pueden usar las instalaciones de resort cercanas',
    category: 'ubicacion',
  },
  {
    id: 'vista_mar',
    label: 'Vista al mar',
    category: 'ubicacion',
    featuredPriority: 12,
    aliases: ['Vista al Mar'],
  },
  {
    id: 'vista_montana',
    label: 'Vista a la montaña',
    category: 'ubicacion',
    featuredPriority: 13,
    aliases: ['Vista a la Montaña'],
  },
  {
    id: 'senderismo',
    label: 'Senderismo',
    category: 'ubicacion',
  },

  // Exterior
  {
    id: 'mobiliario_exterior',
    label: 'Mobiliario exterior',
    category: 'exterior',
  },
  {
    id: 'elementos_playa',
    label: 'Elementos básicos para la playa',
    subtitle: 'Artículos de playa como toallas, sillas y una sombrilla',
    category: 'exterior',
  },
  {
    id: 'tumbonas',
    label: 'Tumbonas',
    category: 'exterior',
  },
  {
    id: 'zona_fogatas',
    label: 'Zona de fogatas',
    category: 'exterior',
    aliases: ['Zona de Fogatas'],
  },

  // Estacionamiento e instalaciones
  {
    id: 'estacionamiento_gratuito',
    label: 'Estacionamiento gratuito en las instalaciones',
    category: 'estacionamiento_instalaciones',
    featuredPriority: 5,
    aliases: ['Parqueadero', 'Estacionamiento', 'Parqueadero gratis'],
  },
  {
    id: 'parqueadero_privado',
    label: 'Parqueadero privado',
    subtitle: 'Espacio de estacionamiento exclusivo para huéspedes',
    category: 'estacionamiento_instalaciones',
    featuredPriority: 5.1,
    aliases: ['Estacionamiento privado'],
  },
  {
    id: 'parqueadero_sujeto_disponibilidad',
    label: 'Parqueadero sujeto a disponibilidad',
    subtitle: 'Espacios compartidos sujetos a disponibilidad al llegar',
    category: 'estacionamiento_instalaciones',
    featuredPriority: 5.2,
    aliases: ['Estacionamiento sujeto a disponibilidad'],
  },
  {
    id: 'piscina',
    label: 'Piscina',
    category: 'estacionamiento_instalaciones',
    featuredPriority: 6,
  },
  {
    id: 'jacuzzi',
    label: 'Jacuzzi',
    category: 'estacionamiento_instalaciones',
    featuredPriority: 7,
  },

  // Servicios
  {
    id: 'se_permiten_mascotas',
    label: 'Se permiten mascotas',
    subtitle: 'No hay restricciones respecto los animales de asistencia',
    category: 'servicios',
    featuredPriority: 8,
    aliases: ['Pet Friendly', 'Mascotas permitidas'],
  },
  {
    id: 'estadias_largas',
    label: 'Disponible para estadías largas',
    subtitle: 'Permite estadías de 28 días o más',
    category: 'servicios',
  },
  {
    id: 'llegada_autonoma',
    label: 'Llegada autónoma',
    category: 'servicios',
  },
  {
    id: 'cerradura_inteligente',
    label: 'Cerradura inteligente',
    category: 'servicios',
  },
  {
    id: 'desayuno_incluido',
    label: 'Desayuno incluido',
    category: 'servicios',
    aliases: ['Desayuno Incluido'],
  },

  // Reglas de la casa
  {
    id: 'limite_huespedes',
    label: 'Límite estricto de huéspedes por noche',
    subtitle: 'Solo se permiten los huéspedes incluidos en la reserva',
    category: 'reglas_casa',
  },
  {
    id: 'prohibido_fumar',
    label: 'Prohibido fumar',
    subtitle: 'Incluye el vapeo y los cigarrillos electrónicos',
    category: 'reglas_casa',
  },
  {
    id: 'horas_silencio',
    label: 'Horas de silencio',
    subtitle: 'Respetar el horario de descanso nocturno',
    category: 'reglas_casa',
  },
  {
    id: 'no_eventos',
    label: 'No se permite realizar eventos',
    subtitle: 'No se permiten fiestas ni reuniones sociales',
    category: 'reglas_casa',
  },

  // No incluidos
  {
    id: 'no_camaras_seguridad',
    label: 'Cámaras de seguridad en la parte exterior de la propiedad',
    category: 'no_incluidos',
    isNotIncluded: true,
    mutuallyExclusiveWith: 'camaras_seguridad_exterior',
  },
];

// IDs destacados para los filtros rápidos de búsqueda
export const FILTER_FEATURED_AMENITY_IDS: string[] = [
  'wifi',
  'aire_acondicionado',
  'piscina',
  'acceso_playa',
  'vista_mar',
  'vista_montana',
  'cocina',
  'estacionamiento_gratuito',
  'parqueadero_privado',
  'parqueadero_sujeto_disponibilidad',
  'jacuzzi',
  'se_permiten_mascotas',
  'zona_trabajo',
  'lavadora',
  'television',
  'llegada_autonoma',
  'zona_fogatas',
  'desayuno_incluido',
];

function stripDiacritics(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const AMENITY_BY_ID = new Map<string, AmenityDefinition>();
const LOOKUP_BY_NORMALIZED_KEY = new Map<string, AmenityDefinition>();

for (const item of AMENITIES_CATALOG) {
  AMENITY_BY_ID.set(item.id, item);
  LOOKUP_BY_NORMALIZED_KEY.set(stripDiacritics(item.id), item);
  LOOKUP_BY_NORMALIZED_KEY.set(stripDiacritics(item.label), item);
  if (item.aliases) {
    for (const alias of item.aliases) {
      LOOKUP_BY_NORMALIZED_KEY.set(stripDiacritics(alias), item);
    }
  }
}

export function findAmenityDefinition(rawValue: string): AmenityDefinition | undefined {
  if (!rawValue) return undefined;
  const direct = AMENITY_BY_ID.get(rawValue);
  if (direct) return direct;
  return LOOKUP_BY_NORMALIZED_KEY.get(stripDiacritics(rawValue));
}

export function normalizeAmenityId(rawValue: string): string {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) return '';
  const match = findAmenityDefinition(trimmed);
  return match ? match.id : trimmed;
}

export function normalizeAmenityList(rawList: string[] | null | undefined): string[] {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of rawList) {
    const id = normalizeAmenityId(raw);
    if (id && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

export function getAmenityLabel(rawValue: string): string {
  const match = findAmenityDefinition(rawValue);
  return match ? match.label : rawValue;
}

export function getAmenitiesByCategory(categoryId: AmenityCategoryId): AmenityDefinition[] {
  return AMENITIES_CATALOG.filter((a) => a.category === categoryId);
}

export function getFeaturedAmenitiesForPreview(
  rawList: string[] | null | undefined,
  maxItems = 10
): Array<{ id: string; label: string; subtitle?: string; isNotIncluded?: boolean }> {
  const normalized = normalizeAmenityList(rawList);
  const includedItems: Array<{
    id: string;
    label: string;
    subtitle?: string;
    priority: number;
    catalogOrder: number;
  }> = [];

  const orderMap = new Map<string, number>();
  AMENITIES_CATALOG.forEach((a, index) => orderMap.set(a.id, index));

  for (const value of normalized) {
    const def = findAmenityDefinition(value);
    if (def?.isNotIncluded) continue;
    includedItems.push({
      id: def ? def.id : value,
      label: def ? def.label : value,
      subtitle: def?.subtitle,
      priority: def?.featuredPriority ?? 999,
      catalogOrder: def ? (orderMap.get(def.id) ?? 999) : 1000,
    });
  }

  includedItems.sort((a, b) => a.priority - b.priority || a.catalogOrder - b.catalogOrder);
  return includedItems.slice(0, maxItems).map(({ id, label, subtitle }) => ({
    id,
    label,
    subtitle,
  }));
}

export function groupPropertyAmenities(rawList: string[] | null | undefined): Array<{
  category: AmenityCategory;
  items: Array<{ id: string; label: string; subtitle?: string; isNotIncluded?: boolean }>;
}> {
  const normalized = normalizeAmenityList(rawList);
  const grouped = new Map<
    AmenityCategoryId,
    Array<{ id: string; label: string; subtitle?: string; isNotIncluded?: boolean }>
  >();
  const customItems: Array<{ id: string; label: string }> = [];

  for (const value of normalized) {
    const def = findAmenityDefinition(value);
    if (def) {
      const list = grouped.get(def.category) || [];
      list.push({
        id: def.id,
        label: def.label,
        subtitle: def.subtitle,
        isNotIncluded: def.isNotIncluded,
      });
      grouped.set(def.category, list);
    } else {
      customItems.push({ id: value, label: value });
    }
  }

  const sections: Array<{
    category: AmenityCategory;
    items: Array<{ id: string; label: string; subtitle?: string; isNotIncluded?: boolean }>;
  }> = [];

  for (const category of AMENITY_CATEGORIES) {
    const items = grouped.get(category.id);
    if (items && items.length > 0) {
      // Preservar el orden del catálogo dentro de cada categoría
      const catOrder = new Map<string, number>();
      AMENITIES_CATALOG.filter((a) => a.category === category.id).forEach((a, idx) =>
        catOrder.set(a.id, idx)
      );
      items.sort((a, b) => (catOrder.get(a.id) ?? 999) - (catOrder.get(b.id) ?? 999));
      sections.push({ category, items });
    }
  }

  if (customItems.length > 0) {
    sections.push({
      category: { id: 'servicios', title: 'Otras comodidades' },
      items: customItems,
    });
  }

  return sections;
}
