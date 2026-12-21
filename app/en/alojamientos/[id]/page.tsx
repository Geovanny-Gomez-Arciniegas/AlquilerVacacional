import type { Metadata } from 'next';
import PropertyDetailView, {
  buildPropertyMetadata,
} from '@/app/ui/pages/property-detail-view';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return buildPropertyMetadata(id, 'en');
}

export default async function EnglishPropertyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PropertyDetailView id={id} locale="en" />;
}
