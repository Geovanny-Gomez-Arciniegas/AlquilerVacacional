'use client';

import React from 'react';
import { normalizeAmenityId } from '@/app/lib/amenities';

interface AmenityIconProps {
  amenityId: string;
  className?: string;
}

export default function AmenityIcon({
  amenityId,
  className = 'w-6 h-6',
}: AmenityIconProps) {
  const id = normalizeAmenityId(amenityId);

  const svgProps: React.SVGProps<SVGSVGElement> = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className,
    'aria-hidden': true,
  };

  switch (id) {
    // 1. Baño
    case 'secadora_de_pelo':
      return (
        <svg {...svgProps}>
          <path d="M5 9.5a3.5 3.5 0 0 1 3.5-3.5h1.2l7.8-1.5v10l-7.8-1.5H8.5A3.5 3.5 0 0 1 5 9.5Z" />
          <circle cx="8.5" cy="9.5" r="1.2" />
          <path d="M8.5 13 7 19.5a1 1 0 0 0 1 1.2h1.6a1 1 0 0 0 1-.8l1-5.6" />
          <path d="M19.5 7.5h1.5M19.5 9.5h2M19.5 11.5h1.5" />
        </svg>
      );

    case 'productos_de_limpieza':
      return (
        <svg {...svgProps}>
          <path d="M5.5 10h13l-1.3 9a2 2 0 0 1-2 1.7H8.8a2 2 0 0 1-2-1.7L5.5 10Z" />
          <path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10" />
          <path d="M6.5 10c0-1.5 1.2-2.5 2.7-2.5h1.3v5.5H8a1.5 1.5 0 0 1-1.5-1.5V10Z" />
          <path d="M10.5 13.5h5" />
        </svg>
      );

    case 'jabon_corporal':
      return (
        <svg {...svgProps}>
          <path d="M8 6.5h4M10 6.5V9" />
          <path d="M7.5 9h5a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z" />
          <path d="M8.5 14h3" />
          <circle cx="17.5" cy="7.5" r="1.3" />
          <circle cx="18.8" cy="11.5" r="0.9" />
          <circle cx="16.2" cy="13.5" r="0.6" />
        </svg>
      );

    case 'agua_caliente':
      return (
        <svg {...svgProps}>
          <path d="M4 13.5h16v2.5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-2.5Z" />
          <path d="M6.5 13.5V7a2.5 2.5 0 0 1 4-2" />
          <path d="M9.5 4.2 12 6.7" />
          <path d="M12.5 10.5c0-1.2 1-1.8 1-3M15.5 10.5c0-1.2 1-1.8 1-3M18.5 10.5c0-1.2 1-1.8 1-3" />
        </svg>
      );

    case 'gel_de_ducha':
      return (
        <svg {...svgProps}>
          <path d="M8.5 4.5h4.5M10 4.5v3" />
          <path d="M7.2 7.5h5.6a1.7 1.7 0 0 1 1.7 1.7V19a1.8 1.8 0 0 1-1.8 1.8H7.3A1.8 1.8 0 0 1 5.5 19V9.2a1.7 1.7 0 0 1 1.7-1.7Z" />
          <path d="M5.5 12h9" />
          <circle cx="17.8" cy="7.2" r="1.2" />
          <circle cx="18.5" cy="11.2" r="0.8" />
        </svg>
      );

    // 2. Dormitorio y lavadero
    case 'lavadora':
      return (
        <svg {...svgProps}>
          <rect x="4" y="3.5" width="16" height="17" rx="2" />
          <path d="M4 7.5h16" />
          <circle cx="7.5" cy="5.5" r="0.6" fill="currentColor" stroke="none" />
          <circle cx="10" cy="5.5" r="0.6" fill="currentColor" stroke="none" />
          <circle cx="12" cy="14" r="4.2" />
          <path d="M8.8 14.5c1.1-1.2 2.2-1.2 3.2 0s2.1 1.2 3.2 0" />
        </svg>
      );

    case 'secadora':
      return (
        <svg {...svgProps}>
          <rect x="4" y="3.5" width="16" height="17" rx="2" />
          <path d="M4 7.5h16" />
          <path d="M15.5 5.5h2" />
          <circle cx="12" cy="14" r="4.2" />
          <path d="M10.5 12.6c1-.8 2.4-.5 2.8.6.4 1.1-.4 2.3-1.5 2.3" />
          <circle cx="12" cy="14" r="1.2" />
        </svg>
      );

    case 'servicios_basicos':
      return (
        <svg {...svgProps}>
          <path d="M5 5h4.5l-.8 13.5a1 1 0 0 1-1 1H6.8a1 1 0 0 1-1-1L5 5Z" />
          <path d="M5.6 9.5h3.3" />
          <path d="M13 4.5v15" />
          <path d="M13 5.5h2M13 7.5h2" />
          <rect x="16.5" y="4.5" width="3" height="15" rx="1" />
          <path d="M16.5 8h3M16.5 11.5h3M16.5 15h3" />
        </svg>
      );

    case 'ganchos_ropa':
      return (
        <svg {...svgProps}>
          <path d="M12 7a2 2 0 1 0-2-2" />
          <path d="M12 7v2l8.2 6.2a1.3 1.3 0 0 1-.8 2.3H4.6a1.3 1.3 0 0 1-.8-2.3L12 9" />
        </svg>
      );

    case 'sabanas':
      return (
        <svg {...svgProps}>
          <path d="M5 7a2 2 0 0 1 2-2h8.5L19 8.5V16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7Z" />
          <path d="M15.5 5v3.5H19" />
          <path d="M5 13.5h14" />
          <path d="M5 16h14" />
        </svg>
      );

    case 'almohadas_mantas':
      return (
        <svg {...svgProps}>
          <path d="M4.5 7.5c2.2 1 12.8 1 15 0-.8 2.5-.8 6.5 0 9-2.2-1-12.8-1-15 0 .8-2.5.8-6.5 0-9Z" />
          <path d="M4.5 7.5 3.5 6.5M19.5 7.5l1-1M4.5 16.5l-1 1M19.5 16.5l1 1" />
        </svg>
      );

    case 'cortinas_opacas':
      return (
        <svg {...svgProps}>
          <path d="M4 5h16" />
          <rect x="5.5" y="5" width="13" height="10.5" rx="1" />
          <path d="M5.5 12h13" />
          <path d="M12 15.5V18" />
          <circle cx="12" cy="19.2" r="1.2" />
        </svg>
      );

    case 'plancha':
      return (
        <svg {...svgProps}>
          <path d="M5 14.5h14l-.9-3.8A4.2 4.2 0 0 0 14 7.5H7.5" />
          <path d="M5 14.5c0-2.5 2-4.5 4.8-4.5H18" />
          <path d="M5 14.5v1.5h14v-1.5" />
          <circle cx="9" cy="18.8" r="0.6" fill="currentColor" stroke="none" />
          <circle cx="12" cy="18.8" r="0.6" fill="currentColor" stroke="none" />
          <circle cx="15" cy="18.8" r="0.6" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'tendedero_ropa':
      return (
        <svg {...svgProps}>
          <path d="M12 6.5a1.8 1.8 0 1 0-1.8-1.8" />
          <path d="M12 6.5v1.8l7.5 5.4a1.2 1.2 0 0 1-.7 2.1H5.2a1.2 1.2 0 0 1-.7-2.1L12 8.3" />
          <path d="M7.5 19h9" />
        </svg>
      );

    case 'espacio_guardar_ropa':
      return (
        <svg {...svgProps}>
          <rect x="5" y="3.5" width="14" height="16" rx="1.5" />
          <path d="M12 3.5v11.5" />
          <path d="M5 15h14" />
          <path d="M9.5 9.5v2M14.5 9.5v2" />
          <path d="M10.5 17.2h3" />
          <path d="M7 19.5v1.5M17 19.5v1.5" />
        </svg>
      );

    // 3. Entretenimiento
    case 'television':
      return (
        <svg {...svgProps}>
          <rect x="3.5" y="5" width="17" height="11.5" rx="2" />
          <path d="M9 19.5h6M12 16.5v3" />
        </svg>
      );

    // 4. Calefacción y refrigeración
    case 'aire_acondicionado':
      return (
        <svg {...svgProps}>
          <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />
          <path d="M9.8 4.8 12 7l2.2-2.2M9.8 19.2 12 17l2.2 2.2" />
          <path d="M5 10.6 7.8 9.6 6.8 6.8M19 13.4l-2.8 1 1 2.8" />
          <path d="M17.2 6.8l-1 2.8 2.8 1M6.8 17.2l1-2.8-2.8-1" />
        </svg>
      );

    case 'calefaccion':
      return (
        <svg {...svgProps}>
          <path d="M14 14.2V5.5a2 2 0 1 0-4 0v8.7a3.8 3.8 0 1 0 4 0Z" />
          <circle cx="12" cy="17" r="1.4" />
          <path d="M12 9v6.6" />
        </svg>
      );

    // 5. Seguridad en el hogar
    case 'detector_humo':
      return (
        <svg {...svgProps}>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="12" r="4.5" />
          <circle cx="12" cy="12" r="1.2" />
          <path d="M12 5.5v1M12 17.5v1M5.5 12h1M17.5 12h1" />
        </svg>
      );

    case 'detector_monoxido':
      return (
        <svg {...svgProps}>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <circle cx="12" cy="12" r="4.3" />
          <circle cx="12" cy="12" r="1.2" />
          <circle cx="7.5" cy="7.5" r="0.6" fill="currentColor" stroke="none" />
          <circle cx="16.5" cy="16.5" r="0.6" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'camaras_seguridad_exterior':
      return (
        <svg {...svgProps}>
          <rect x="3.5" y="7" width="12.5" height="9" rx="2" />
          <path d="m16 10 4.5-2.5v8L16 13" />
          <path d="M7.5 16v3.5h-3" />
        </svg>
      );

    case 'caja_fuerte':
      return (
        <svg {...svgProps}>
          <rect x="4" y="4.5" width="16" height="14" rx="2" />
          <rect x="6.5" y="7" width="11" height="9" rx="1" />
          <circle cx="12.5" cy="11.5" r="2.2" />
          <path d="M12.5 9.3v1M12.5 12.7v1M10.3 11.5h1M13.7 11.5h1" />
          <path d="M6.5 9.5v4" />
          <path d="M6.5 18.5V20M17.5 18.5V20" />
        </svg>
      );

    // 6. Internet y oficina
    case 'wifi':
      return (
        <svg {...svgProps}>
          <path d="M3.5 9.2a12.5 12.5 0 0 1 17 0" />
          <path d="M6.8 12.6a8 8 0 0 1 10.4 0" />
          <path d="M10 15.9a3.5 3.5 0 0 1 4 0" />
          <circle cx="12" cy="19" r="1" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'zona_trabajo':
      return (
        <svg {...svgProps}>
          <path d="M3.5 14h17" />
          <path d="M5.5 14v6M18.5 14v6" />
          <path d="M5.5 17.5h13" />
          <path d="M7 14v-3.5h4.5V14" />
          <path d="M15.5 14v-4.5" />
          <path d="M13.5 9.5h4l-.8-3.5h-2.4l-.8 3.5Z" />
        </svg>
      );

    // 7. Utensilios y vajilla
    case 'cocina':
      return (
        <svg {...svgProps}>
          <path d="M6 4v16" />
          <path d="M6 4c1.6 1.5 2 4.5 2 8.5H6" />
          <path d="M12 4v16" />
          <path d="M10.5 4h3v4.5a1.5 1.5 0 0 1-3 0V4Z" />
          <path d="M18 12v8" />
          <ellipse cx="18" cy="8" rx="2" ry="4" />
          <path d="M18 4v8" />
        </svg>
      );

    case 'refrigerador':
      return (
        <svg {...svgProps}>
          <rect x="6" y="3.5" width="12" height="17" rx="2" />
          <path d="M6 10h12" />
          <path d="M9 6.5v1.8M9 12.5v3" />
        </svg>
      );

    case 'microondas':
      return (
        <svg {...svgProps}>
          <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
          <rect x="6" y="8" width="9.5" height="8" rx="1" />
          <path d="M8.5 14h4.5" />
          <circle cx="18" cy="9.2" r="0.6" fill="currentColor" stroke="none" />
          <circle cx="18" cy="11.8" r="0.6" fill="currentColor" stroke="none" />
          <path d="M17.5 14.8h1" />
        </svg>
      );

    case 'utensilios_cocinar':
      return (
        <svg {...svgProps}>
          <path d="M6.5 4v16" />
          <path d="M6.5 4c1.6 1.8 1.8 5 1.8 8H6.5" />
          <path d="M12 10.5V20" />
          <rect x="10.2" y="4" width="3.6" height="6.5" rx="0.8" />
          <path d="M17.5 12v8" />
          <path d="M15.8 7.5c0-2 1.7-3.5 1.7-3.5s1.7 1.5 1.7 3.5a1.7 1.7 0 1 1-3.4 0Z" />
        </svg>
      );

    case 'platos_cubiertos':
      return (
        <svg {...svgProps}>
          <path d="M5.5 4.5v5a2 2 0 0 0 4 0v-5M7.5 4.5V20" />
          <path d="M18.5 5.2a7 7 0 0 0 0 13.6" />
          <path d="M18.5 8.5a3.7 3.7 0 0 0 0 7" />
        </svg>
      );

    case 'mininevera':
      return (
        <svg {...svgProps}>
          <rect x="5" y="5" width="14" height="14" rx="2" />
          <path d="M5 10.5h14" />
          <path d="M8.5 7.7h2" />
          <path d="M9 19v-4.2l.8-1.3h.4l.8 1.3V19" />
          <path d="M13 19v-4.2l.8-1.3h.4l.8 1.3V19" />
        </svg>
      );

    case 'congelador':
      return (
        <svg {...svgProps}>
          <rect x="6" y="3.5" width="12" height="17" rx="2" />
          <path d="M6 10.5h12" />
          <path d="M12 5.5v3.5M10.5 6.4l3 1.7M13.5 6.4l-3 1.7" />
          <path d="M9 13v2.5" />
        </svg>
      );

    case 'estufa':
      return (
        <svg {...svgProps}>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <circle cx="9" cy="9" r="2" />
          <circle cx="15" cy="9" r="2" />
          <circle cx="9" cy="15" r="2" />
          <circle cx="15" cy="15" r="2" />
        </svg>
      );

    case 'horno':
      return (
        <svg {...svgProps}>
          <rect x="4" y="4.5" width="16" height="15" rx="2" />
          <path d="M4 8.5h16" />
          <circle cx="8" cy="6.5" r="0.6" fill="currentColor" stroke="none" />
          <circle cx="12" cy="6.5" r="0.6" fill="currentColor" stroke="none" />
          <circle cx="16" cy="6.5" r="0.6" fill="currentColor" stroke="none" />
          <rect x="7" y="11" width="10" height="6" rx="1" />
          <path d="M9 13.5h6" />
        </svg>
      );

    case 'hervidor_agua':
      return (
        <svg {...svgProps}>
          <path d="M7 8h9l1.2 10H5.8L7 8Z" />
          <path d="M7 8 5 9.5l1.3 2" />
          <path d="M16 9.5h2a1.8 1.8 0 0 1 1.8 1.8v2.4a1.8 1.8 0 0 1-1.8 1.8h-1.2" />
          <path d="M8.5 8V6.2a1.2 1.2 0 0 1 1.2-1.2h3.6a1.2 1.2 0 0 1 1.2 1.2V8" />
          <path d="M6 20h11" />
        </svg>
      );

    case 'cafetera':
      return (
        <svg {...svgProps}>
          <path d="M5.5 4.5h12a1 1 0 0 1 1 1v2.5H7.5V19h11" />
          <path d="M5.5 4.5V19a1 1 0 0 0 1 1H18" />
          <path d="M10 11h5.5l1 5.5a1.5 1.5 0 0 1-1.5 1.5h-4.5a1.5 1.5 0 0 1-1.5-1.5L10 11Z" />
          <path d="M15.8 12.5h1.5a1.2 1.2 0 0 1 1.2 1.2v1.1a1.2 1.2 0 0 1-1.2 1.2h-1" />
          <path d="M12.7 8v3" />
        </svg>
      );

    case 'copas_vino':
      return (
        <svg {...svgProps}>
          <path d="M8 4h8l.6 4.5a4.6 4.6 0 0 1-9.2 0L8 4Z" />
          <path d="M7.8 9.2c1.4-.9 3-.9 4.2 0s2.8.9 4.2 0" />
          <path d="M12 13.5V20M8.5 20h7" />
        </svg>
      );

    case 'tostadora':
      return (
        <svg {...svgProps}>
          <path d="M5 11a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 17.5V11Z" />
          <path d="M7.5 9V6.8a1.8 1.8 0 0 1 1.8-1.8h5.4a1.8 1.8 0 0 1 1.8 1.8V9" />
          <path d="M19 13h1.5M7 19v1M17 19v1" />
        </svg>
      );

    case 'bandeja_hornear':
      return (
        <svg {...svgProps}>
          <path d="M3.5 16.5h17l-1.2 2H4.7l-1.2-2Z" />
          <path d="M6.5 16.5v-1.8a4.5 4.5 0 0 1 4.5-4.5h2a4.5 4.5 0 0 1 4.5 4.5v1.8" />
          <path d="M9.5 13.5h5" />
          <path d="M9 7.5c0-1 .8-1.4.8-2.3M12 7.5c0-1 .8-1.4.8-2.3M15 7.5c0-1 .8-1.4.8-2.3" />
        </svg>
      );

    case 'licuadora':
      return (
        <svg {...svgProps}>
          <path d="M7.5 5.5h9L15.2 15H8.8L7.5 5.5Z" />
          <path d="M9 5.5V4h6v1.5" />
          <path d="M16.2 7.5h1.6a1.4 1.4 0 0 1 1.4 1.4v2.6a1.4 1.4 0 0 1-1.4 1.4h-2" />
          <path d="M8.2 15h7.6l.7 4.5H7.5L8.2 15Z" />
          <circle cx="12" cy="17.3" r="0.7" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'mesa_comedor':
      return (
        <svg {...svgProps}>
          <path d="M7 12h10M12 12v7.5M9.5 19.5h5" />
          <path d="M4.5 8.5v11M4.5 14.5h3.2v5" />
          <path d="M19.5 8.5v11M19.5 14.5h-3.2v5" />
        </svg>
      );

    // 8. Características de la ubicación
    case 'acceso_playa':
      return (
        <svg {...svgProps}>
          <path d="M7.5 12a4.5 4.5 0 1 1 9 0" />
          <path d="M4 13.5c1.3-1 2.7-1 4 0s2.7 1 4 0 2.7-1 4 0 2.7 1 4 0" />
          <path d="M4 16.8c1.3-1 2.7-1 4 0s2.7 1 4 0 2.7-1 4 0 2.7 1 4 0" />
          <path d="M4 20c1.3-1 2.7-1 4 0s2.7 1 4 0 2.7-1 4 0 2.7 1 4 0" />
        </svg>
      );

    case 'acceso_resort':
      return (
        <svg {...svgProps}>
          <path d="M5.2 10.2a7.5 7.5 0 0 1 13.4 3.4L5.2 10.2Z" />
          <path d="M11.9 11.9 9.5 20" />
          <path d="M12.9 6.3 13.4 4.8" />
          <circle cx="5.8" cy="17.8" r="1.8" />
        </svg>
      );

    case 'vista_mar':
      return (
        <svg {...svgProps}>
          <circle cx="12" cy="7.5" r="2.5" />
          <path d="M3.5 14.5c1.5-1.2 3-1.2 4.5 0s3 1.2 4.5 0 3-1.2 4.5 0 3 1.2 3.5 0" />
          <path d="M3.5 18.5c1.5-1.2 3-1.2 4.5 0s3 1.2 4.5 0 3-1.2 4.5 0 3 1.2 3.5 0" />
        </svg>
      );

    case 'vista_montana':
      return (
        <svg {...svgProps}>
          <path d="m3.5 18.5 6-10.5 4.2 7 2.5-3.8 4.3 7.3H3.5Z" />
          <path d="m7.6 11.4 1.9 1.3 1.8-1.3" />
          <circle cx="17.5" cy="6.5" r="1.5" />
        </svg>
      );

    case 'senderismo':
      return (
        <svg {...svgProps}>
          <path d="m12 4-4.5 6.5h3L7 16h10l-3.5-5.5h3L12 4Z" />
          <path d="M12 16v4" />
          <path d="M4.5 20c2.5-1.5 5.5-.5 7.5 0s5 1.5 7.5 0" />
        </svg>
      );

    // 9. Exterior
    case 'mobiliario_exterior':
      return (
        <svg {...svgProps}>
          <path d="M5 10.5a7 7 0 0 1 14 0H5Z" />
          <path d="M12 3.5v16" />
          <path d="M7.5 14.5h9" />
          <path d="M4.8 12.5v7M4.8 16h2.8v3.5" />
          <path d="M19.2 12.5v7M19.2 16h-2.8v3.5" />
        </svg>
      );

    case 'elementos_playa':
      return (
        <svg {...svgProps}>
          <path d="M5.5 9.8a7.5 7.5 0 0 1 13.2 3.7L5.5 9.8Z" />
          <path d="M12.1 11.6 9.7 19.8" />
          <path d="M10.5 6.2 12.1 11.6M15.8 7.8l-3.7 3.8" />
          <circle cx="6" cy="17.8" r="1.8" />
        </svg>
      );

    case 'tumbonas':
      return (
        <svg {...svgProps}>
          <path d="M4 15.5h11.5l4-5" />
          <path d="M6.5 15.5 5 19.5M14.5 15.5l1.5 4" />
          <circle cx="8" cy="7.5" r="2" />
          <path d="M8 3.8v1M4.5 7.5h1M10.5 7.5h1M5.5 5l.7.7M10.5 5l-.7.7" />
        </svg>
      );

    case 'zona_fogatas':
      return (
        <svg {...svgProps}>
          <path d="M12 4.5c2.2 2.4 4.2 4.8 4.2 7.5a4.2 4.2 0 1 1-8.4 0c0-1.6.7-3 1.7-4.3.2 1.2 1 2 1.8 2-.2-1.8.2-3.7.7-5.2Z" />
          <path d="m5.5 18.5 13-2M5.5 16.5l13 2" />
        </svg>
      );

    // 10. Estacionamiento e instalaciones
    case 'estacionamiento_gratuito':
      return (
        <svg {...svgProps}>
          <path d="M5.5 11.5 7.2 7a2 2 0 0 1 1.9-1.3h5.8a2 2 0 0 1 1.9 1.3l1.7 4.5" />
          <rect x="4" y="11.5" width="16" height="5.5" rx="1.5" />
          <path d="M6.5 17v2M17.5 17v2" />
          <circle cx="7.5" cy="14.2" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="16.5" cy="14.2" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'parqueadero_privado':
      return (
        <svg {...svgProps}>
          <path d="M3.5 9.5 12 4l8.5 5.5" />
          <path d="M5.5 14 7 10.5a1.5 1.5 0 0 1 1.4-1h7.2a1.5 1.5 0 0 1 1.4 1L18.5 14" />
          <rect x="4.5" y="14" width="15" height="4.5" rx="1.2" />
          <path d="M6.8 18.5V20M17.2 18.5V20" />
          <circle cx="7.8" cy="16.2" r="0.7" fill="currentColor" stroke="none" />
          <circle cx="16.2" cy="16.2" r="0.7" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'parqueadero_sujeto_disponibilidad':
      return (
        <svg {...svgProps}>
          <path d="M12 19H6a2.5 2.5 0 0 1-2.5-2.5v-10A2.5 2.5 0 0 1 6 4h8.5A2.5 2.5 0 0 1 17 6.5v3.2" />
          <path d="M7.5 14.5v-7h2.7a2.1 2.1 0 0 1 0 4.2H7.5" />
          <circle cx="17" cy="16.5" r="3.8" />
          <path d="M17 14.8v1.8l1.2.8" />
        </svg>
      );

    case 'piscina':
      return (
        <svg {...svgProps}>
          <path d="M8.5 14V6.5a1.5 1.5 0 0 1 3 0" />
          <path d="M14.5 14V6.5a1.5 1.5 0 0 1 3 0" />
          <path d="M8.5 9.5h6M8.5 12h6" />
          <path d="M4 16.5c1.3-1 2.7-1 4 0s2.7 1 4 0 2.7-1 4 0 2.7 1 4 0" />
          <path d="M4 19.8c1.3-1 2.7-1 4 0s2.7 1 4 0 2.7-1 4 0 2.7 1 4 0" />
        </svg>
      );

    case 'jacuzzi':
      return (
        <svg {...svgProps}>
          <rect x="4.5" y="13.5" width="15" height="6.5" rx="1.5" />
          <circle cx="9.2" cy="9.5" r="1.4" />
          <path d="M7.5 13.5c.8-1.5 2.8-1.5 3.8 0" />
          <path d="M14.5 11c0-1.3 1-2 1-3.3M17.5 11c0-1.3 1-2 1-3.3" />
        </svg>
      );

    // 11. Servicios
    case 'se_permiten_mascotas':
      return (
        <svg {...svgProps}>
          <ellipse cx="6.2" cy="11" rx="1.4" ry="1.9" />
          <ellipse cx="9.8" cy="7.5" rx="1.4" ry="1.9" />
          <ellipse cx="14.2" cy="7.5" rx="1.4" ry="1.9" />
          <ellipse cx="17.8" cy="11" rx="1.4" ry="1.9" />
          <path d="M12 12.5c-2.6 0-4.6 2-4.6 4.1 0 1.4 1.1 2.4 2.5 2.4 1 0 1.4-.4 2.1-.4s1.1.4 2.1.4c1.4 0 2.5-1 2.5-2.4 0-2.1-2-4.1-4.6-4.1Z" />
        </svg>
      );

    case 'estadias_largas':
      return (
        <svg {...svgProps}>
          <rect x="4.5" y="5.5" width="15" height="14" rx="2" />
          <path d="M8.5 3.5v3.5M15.5 3.5v3.5M4.5 10h15" />
          <path d="M14 19.5v-4a1 1 0 0 1 1-1h4.5" />
        </svg>
      );

    case 'llegada_autonoma':
      return (
        <svg {...svgProps}>
          <circle cx="8.5" cy="9" r="3.8" />
          <circle cx="8.5" cy="9" r="1.2" />
          <path d="m11.3 11.8 8.2 8.2" />
          <path d="m16.5 17-2 2M19 19.5l-1.5 1.5" />
        </svg>
      );

    case 'cerradura_inteligente':
      return (
        <svg {...svgProps}>
          <rect x="6.5" y="4" width="11" height="16" rx="1.8" />
          <path d="M4.5 20h15" />
          <circle cx="12" cy="11.5" r="2.2" />
          <path d="M12 11.5v3.2" />
          <circle cx="12" cy="7.5" r="0.7" fill="currentColor" stroke="none" />
        </svg>
      );

    case 'desayuno_incluido':
      return (
        <svg {...svgProps}>
          <path d="M5 11h10.5v4.5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V11Z" />
          <path d="M15.5 12h1.8a2 2 0 0 1 0 4h-1.8" />
          <path d="M7.5 7.8c0-1 .8-1.4.8-2.3M10.5 7.8c0-1 .8-1.4.8-2.3M13.5 7.8c0-1 .8-1.4.8-2.3" />
        </svg>
      );

    // 12. Reglas de la casa
    case 'limite_huespedes':
      return (
        <svg {...svgProps}>
          <circle cx="12" cy="7.5" r="2.3" />
          <path d="M8.5 16.5a3.5 3.5 0 0 1 7 0" />
          <circle cx="6.2" cy="9.5" r="1.7" />
          <path d="M3.5 16.5a2.8 2.8 0 0 1 4-2.5" />
          <circle cx="17.8" cy="9.5" r="1.7" />
          <path d="M20.5 16.5a2.8 2.8 0 0 0-4-2.5" />
        </svg>
      );

    case 'prohibido_fumar':
      return (
        <svg {...svgProps}>
          <path d="M4.5 4.5 19.5 19.5" />
          <path d="M4 14.5h9M16 14.5h4v3h-1.5" />
          <path d="M4 14.5v3h10.5" />
          <path d="M16.5 11.5c0-1.2 1-1.6 1-2.8M19 11.5c0-1 .8-1.4.8-2.4" />
        </svg>
      );

    case 'horas_silencio':
      return (
        <svg {...svgProps}>
          <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z" />
        </svg>
      );

    case 'no_eventos':
      return (
        <svg {...svgProps}>
          <path d="M4.5 4.5 19.5 19.5" />
          <path d="M9 6.2a4 4 0 0 1 6.5 3.1c0 1.4-.6 2.6-1.5 3.5" />
          <path d="M8.5 8.5c-.3.4-.5.9-.5 1.5 0 2.2 1.8 4 4 4 .5 0 1-.1 1.4-.3" />
          <path d="M12 14v3.5c0 1-.8 1.8-1.8 1.8" />
        </svg>
      );

    // 13. No incluidos
    case 'no_camaras_seguridad':
      return (
        <svg {...svgProps}>
          <path d="M4.5 4.5 19.5 19.5" />
          <path d="M10.5 7.5h4a1.8 1.8 0 0 1 1.8 1.8v4" />
          <path d="M16.3 10.2 20 8v7.5l-2.5-1.5" />
          <path d="M13 16H6a1.8 1.8 0 0 1-1.8-1.8V9.3c0-.5.2-1 .5-1.3" />
          <path d="M7.5 16v3.5h-2.5" />
        </svg>
      );

    // Fallback para comodidades personalizadas o heredadas desconocidas
    default:
      return (
        <svg {...svgProps}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="m8.8 12.2 2.2 2.2 4.3-4.6" />
        </svg>
      );
  }
}
