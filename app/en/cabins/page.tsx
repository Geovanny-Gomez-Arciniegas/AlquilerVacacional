import type { Metadata } from 'next';
import CategoryView from '@/app/ui/pages/category-view';
import type { HomeSearchParams } from '@/app/ui/pages/home-view';
import { toAbsoluteUrl } from '@/app/lib/site-url';

export const metadata: Metadata = {
  title: 'Eco Cabins near Tayrona, Minca & Santa Marta',
  description:
    'Discover eco-friendly cabins surrounded by nature in Minca, Tayrona, and Santa Marta, Colombia.',
  alternates: {
    canonical: toAbsoluteUrl('/en/cabins'),
    languages: {
      'es-CO': toAbsoluteUrl('/Cabanas'),
      'en-US': toAbsoluteUrl('/en/cabins'),
      'x-default': toAbsoluteUrl('/Cabanas'),
    },
  },
};

export default async function EnglishCabinsPage({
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
      locale="en"
    />
  );
}
