import type { Metadata } from 'next';
import CategoryView from '@/app/ui/pages/category-view';
import type { HomeSearchParams } from '@/app/ui/pages/home-view';
import { toAbsoluteUrl } from '@/app/lib/site-url';

export const metadata: Metadata = {
  title: 'Casas Vacacionales con Piscina en Santa Marta',
  description:
    'Alquiler de casas vacacionales amplias para familias y grupos en Santa Marta, Centro Histórico y Cartagena. Piscina, aire acondicionado y WiFi.',
  alternates: {
    canonical: toAbsoluteUrl('/Casas'),
    languages: {
      'es-CO': toAbsoluteUrl('/Casas'),
      'en-US': toAbsoluteUrl('/en/houses'),
      'x-default': toAbsoluteUrl('/Casas'),
    },
  },
};

export default async function CasasPage({
  searchParams,
}: {
  searchParams?: Promise<HomeSearchParams>;
}) {
  return (
    <CategoryView
      categoryQuery="Casa"
      titleEs="Casas"
      titleEn="Vacation Houses"
      subtitleEs="Casas amplias e ideales para familias y grupos en la costa y montaña."
      subtitleEn="Spacious vacation homes ideal for families and groups by the coast or mountains."
      searchParams={searchParams}
      locale="es"
    />
  );
}
