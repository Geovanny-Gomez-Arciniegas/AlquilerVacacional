import type { Metadata } from 'next';
import CategoryView from '@/app/ui/pages/category-view';
import type { HomeSearchParams } from '@/app/ui/pages/home-view';
import { toAbsoluteUrl } from '@/app/lib/site-url';

export const metadata: Metadata = {
  title: 'Beachfront Apartments in Santa Marta & El Rodadero',
  description:
    'Book ocean-view vacation apartments and condos in El Rodadero, Bello Horizonte, Pozos Colorados, and Cartagena with fast WiFi and AC.',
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
