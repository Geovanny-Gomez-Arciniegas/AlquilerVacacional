import HomeView, { HomeSearchParams } from '@/app/ui/pages/home-view';

export default async function EnglishHomePage({
  searchParams,
}: {
  searchParams?: Promise<HomeSearchParams>;
}) {
  return <HomeView searchParams={searchParams} locale="en" />;
}
