import type { Metadata } from 'next';
import CategoryView from '@/app/ui/pages/category-view';
import type { HomeSearchParams } from '@/app/ui/pages/home-view';
import { toAbsoluteUrl } from '@/app/lib/site-url';

export const metadata: Metadata = {
  title: 'Private Rooms in Santa Marta, Tayrona & Minca',
  description:
    'Cozy private rooms with WiFi and AC in Santa Marta Historic Center, Taganga, and Minca. Ideal for solo travelers, couples, and digital nomads.',
  alternates: {
    canonical: toAbsoluteUrl('/en/rooms'),
    languages: {
      'es-CO': toAbsoluteUrl('/Habitaciones'),
      'en-US': toAbsoluteUrl('/en/rooms'),
      'x-default': toAbsoluteUrl('/Habitaciones'),
    },
  },
};

export default async function EnglishRoomsPage({
  searchParams,
}: {
  searchParams?: Promise<HomeSearchParams>;
}) {
  return (
    <CategoryView
      categoryQuery="Habitación"
      titleEs="Habitaciones"
      titleEn="Private Rooms"
      subtitleEs="Habitaciones cómodas y privadas en ubicaciones estratégicas."
      subtitleEn="Comfortable private rooms in great locations for solo travelers and couples."
      searchParams={searchParams}
      locale="en"
    />
  );
}
