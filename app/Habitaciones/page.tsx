import type { Metadata } from 'next';
import CategoryView from '@/app/ui/pages/category-view';
import type { HomeSearchParams } from '@/app/ui/pages/home-view';
import { toAbsoluteUrl } from '@/app/lib/site-url';

export const metadata: Metadata = {
  title: 'Habitaciones Privadas en Santa Marta y Colombia',
  description:
    'Habitaciones cómodas y privadas en Santa Marta, Minca y destinos turísticos de Colombia.',
  alternates: {
    canonical: toAbsoluteUrl('/Habitaciones'),
    languages: {
      'es-CO': toAbsoluteUrl('/Habitaciones'),
      'en-US': toAbsoluteUrl('/en/rooms'),
      'x-default': toAbsoluteUrl('/Habitaciones'),
    },
  },
};

export default async function HabitacionesPage({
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
      locale="es"
    />
  );
}
