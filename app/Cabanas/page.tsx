import type { Metadata } from 'next';
import CategoryView from '@/app/ui/pages/category-view';
import type { HomeSearchParams } from '@/app/ui/pages/home-view';
import { toAbsoluteUrl } from '@/app/lib/site-url';

export const metadata: Metadata = {
  title: 'Cabañas en Santa Marta, Parque Tayrona y Minca',
  description:
    'Reserva cabañas ecológicas frente al mar y en la montaña en Taganga, Parque Tayrona y Minca. Alojamiento natural con reserva directa.',
  alternates: {
    canonical: toAbsoluteUrl('/Cabanas'),
    languages: {
      'es-CO': toAbsoluteUrl('/Cabanas'),
      'en-US': toAbsoluteUrl('/en/cabins'),
      'x-default': toAbsoluteUrl('/Cabanas'),
    },
  },
};

export default async function CabanasPage({
  searchParams,
}: {
  searchParams?: Promise<HomeSearchParams>;
}) {
  return (
    <CategoryView
      categoryQuery="Cabaña"
      titleEs="Cabañas"
      titleEn="Cabins"
      subtitleEs="Refugios ecológicos inmersos en la naturaleza de Minca, Tayrona y el Caribe."
      subtitleEn="Eco-friendly retreats surrounded by nature in Minca, Tayrona, and the Caribbean."
      searchParams={searchParams}
      locale="es"
    />
  );
}
