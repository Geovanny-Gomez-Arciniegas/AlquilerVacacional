'use client';

import React from 'react';
import type { BedDefinition } from '@/app/lib/beds';

interface BedIconProps {
  kind: BedDefinition['iconKind'];
  className?: string;
}

export default function BedIcon({ kind, className = 'w-6 h-6' }: BedIconProps) {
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

  switch (kind) {
    case 'sofa_bed':
      return (
        <svg {...svgProps}>
          <path d="M5 10V7.5A2.5 2.5 0 0 1 7.5 5h9A2.5 2.5 0 0 1 19 7.5V10" />
          <path d="M3.5 11.5a1.5 1.5 0 0 1 3 0V14h11v-2.5a1.5 1.5 0 0 1 3 0V16a1.5 1.5 0 0 1-1.5 1.5h-14A1.5 1.5 0 0 1 3.5 16v-4.5Z" />
          <path d="M5.5 17.5V19M18.5 17.5V19" />
        </svg>
      );

    case 'trundle':
      return (
        <svg {...svgProps}>
          <path d="M3.5 6.5v11.5M20.5 10v8" />
          <path d="M3.5 12h17M3.5 15.5h17" />
          <path d="M6 12V9.5A1.5 1.5 0 0 1 7.5 8h3A1.5 1.5 0 0 1 12 9.5V12" />
          <path d="M6 15.5V18M18 15.5V18" />
        </svg>
      );

    case 'bunk':
      return (
        <svg {...svgProps}>
          <path d="M4 4v16M20 4v16" />
          <path d="M4 9.5h16M4 16h16" />
          <path d="M6.5 9.5V7.5h4v2M6.5 16v-2h4v2" />
          <path d="M16 9.5V16M16 12.8h4" />
        </svg>
      );

    case 'hammock':
      return (
        <svg {...svgProps}>
          <path d="M3 6.5c2 6 5.5 9.5 9 9.5s7-3.5 9-9.5" />
          <path d="M5 10.5c2.2 2.2 4.6 3.2 7 3.2s4.8-1 7-3.2" />
          <path d="M3 5v3M21 5v3" />
        </svg>
      );

    case 'crib':
      return (
        <svg {...svgProps}>
          <rect x="4" y="7" width="16" height="10" rx="1.5" />
          <path d="M4 19v-2M20 19v-2" />
          <path d="M8 7v10M12 7v10M16 7v10" />
        </svg>
      );

    case 'mattress':
      return (
        <svg {...svgProps}>
          <rect x="3.5" y="13" width="17" height="5" rx="1.5" />
          <path d="M6 13v-1.5A1.5 1.5 0 0 1 7.5 10h3a1.5 1.5 0 0 1 1.5 1.5V13" />
        </svg>
      );

    case 'bed':
    default:
      return (
        <svg {...svgProps}>
          <path d="M3.5 7v11M20.5 11v7" />
          <path d="M3.5 14h17" />
          <path d="M6 14v-3.5A1.5 1.5 0 0 1 7.5 9h3.5a1.5 1.5 0 0 1 1.5 1.5V14" />
          <path d="M12.5 14v-2.5a1.5 1.5 0 0 1 1.5-1.5h4.5a2 2 0 0 1 2 2V14" />
        </svg>
      );
  }
}
