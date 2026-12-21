import type { Metadata } from 'next';
import CategoryView from '@/app/ui/pages/category-view';
import type { HomeSearchParams } from '@/app/ui/pages/home-view';
import { toAbsoluteUrl } from '@/app/lib/site-url';

export const metadata: Metadata = {
  title: 'Private Fincas & Country Estates in Santa Marta',
  description:
    'Book private country estates and eco fincas with pools and mountain views for families and groups in Santa Marta and Colombia.',
  alternates: {
    canonical: toAbsoluteUrl('/en/fincas'),
    languages: {
      'es-CO': toAbsoluteUrl('/Fincas'),
      'en-US': toAbsoluteUrl('/en/fincas'),
      'x-default': toAbsoluteUrl('/Fincas'),
    },
  },
};

export default async function EnglishFincasPage({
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
      locale="en"
    />
  );
}
