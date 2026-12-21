import type { Metadata } from 'next';
import HomeView, { HomeSearchParams } from '@/app/ui/pages/home-view';
import { getSiteUrl, toAbsoluteUrl } from '@/app/lib/site-url';

export const metadata: Metadata = {
  alternates: {
    canonical: getSiteUrl(),
    languages: {
      'es-CO': getSiteUrl(),
      'en-US': toAbsoluteUrl('/en'),
      'x-default': getSiteUrl(),
    },
  },
};

export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<HomeSearchParams>;
}) {
  return <HomeView searchParams={searchParams} locale="es" />;
}
