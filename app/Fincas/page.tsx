import type { Metadata } from 'next';
import CategoryView from '@/app/ui/pages/category-view';
import type { HomeSearchParams } from '@/app/ui/pages/home-view';
import { toAbsoluteUrl } from '@/app/lib/site-url';

export const metadata: Metadata = {
  title: 'Fincas de Descanso en Santa Marta y Colombia',
  description:
    'Alquiler de fincas vacacionales privadas con piscina, zonas verdes y vista a la montaña para familias y grupos en Santa Marta y Colombia.',
  alternates: {
    canonical: toAbsoluteUrl('/Fincas'),
    languages: {
      'es-CO': toAbsoluteUrl('/Fincas'),
      'en-US': toAbsoluteUrl('/en/fincas'),
      'x-default': toAbsoluteUrl('/Fincas'),
    },
  },
};

export default async function FincasPage({
  searchParams,
}: {
  searchParams?: Promise<HomeSearchParams>;
}) {
  return (
    <CategoryView
      categoryQuery="Finca"
      titleEs="Fincas"
      titleEn="Country Estates (Fincas)"
      subtitleEs="Fincas privadas rodeadas de vegetación, piscina y descanso total."
      subtitleEn="Private country estates surrounded by lush nature, pools, and peaceful landscapes."
      searchParams={searchParams}
      locale="es"
    />
  );
}
