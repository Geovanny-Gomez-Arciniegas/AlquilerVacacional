import type { Metadata } from 'next';
import CategoryView from '@/app/ui/pages/category-view';
import type { HomeSearchParams } from '@/app/ui/pages/home-view';
import { toAbsoluteUrl } from '@/app/lib/site-url';

export const metadata: Metadata = {
  title: 'Vacation Houses & Villas with Pool in Santa Marta',
  description:
    'Rent spacious vacation houses and villas for families and groups in Santa Marta and Cartagena with private pools, AC, and direct booking.',
  alternates: {
    canonical: toAbsoluteUrl('/en/houses'),
    languages: {
      'es-CO': toAbsoluteUrl('/Casas'),
      'en-US': toAbsoluteUrl('/en/houses'),
      'x-default': toAbsoluteUrl('/Casas'),
    },
  },
};

export default async function EnglishHousesPage({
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
      locale="en"
    />
  );
}
