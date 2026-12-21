import type { Metadata } from 'next';
import CategoryView from '@/app/ui/pages/category-view';
import type { HomeSearchParams } from '@/app/ui/pages/home-view';
import { toAbsoluteUrl } from '@/app/lib/site-url';

export const metadata: Metadata = {
  title: 'Vacation Apartments in Santa Marta & Rodadero',
  description:
    'Book beachfront and modern vacation apartments in Santa Marta, Rodadero, and Colombia.',
  alternates: {
    canonical: toAbsoluteUrl('/en/apartments'),
    languages: {
      'es-CO': toAbsoluteUrl('/Apartamentos'),
      'en-US': toAbsoluteUrl('/en/apartments'),
      'x-default': toAbsoluteUrl('/Apartamentos'),
    },
  },
};

export default async function EnglishApartmentsPage({
  searchParams,
}: {
  searchParams?: Promise<HomeSearchParams>;
}) {
  return (
    <CategoryView
      categoryQuery="Apartamento"
      titleEs="Apartamentos"
      titleEn="Apartments"
      subtitleEs="Departamentos modernos en la ciudad, Rodadero y frente a la playa."
      subtitleEn="Modern apartments in the city, Rodadero, and right on the beachfront."
      searchParams={searchParams}
      locale="en"
    />
  );
}
