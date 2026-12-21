import { Metadata } from 'next';
import { getSiteUrl, toAbsoluteUrl } from '@/app/lib/site-url';

const SITE_URL = getSiteUrl();
const EN_TITLE = 'EcoBooking Santa Marta - Vacation Rentals & Eco Cabins';
const EN_DESCRIPTION =
  'Book beachfront apartments, eco cabins near Tayrona, and charming vacation homes in Santa Marta and Colombia with direct local rates.';

export const metadata: Metadata = {
  title: {
    template: '%s | EcoBooking',
    default: EN_TITLE,
  },
  description: EN_DESCRIPTION,
  alternates: {
    canonical: toAbsoluteUrl('/en'),
    languages: {
      'es-CO': SITE_URL,
      'en-US': toAbsoluteUrl('/en'),
      'x-default': SITE_URL,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: toAbsoluteUrl('/en'),
    siteName: 'EcoBooking',
    title: EN_TITLE,
    description: EN_DESCRIPTION,
    images: [
      {
        url: '/og-ecobooking.jpg',
        width: 1200,
        height: 630,
        alt: 'EcoBooking Santa Marta — Vacation Rentals in Colombia',
        type: 'image/jpeg',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: EN_TITLE,
    description: EN_DESCRIPTION,
    images: ['/og-ecobooking.jpg'],
  },
};

export default function EnglishLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
