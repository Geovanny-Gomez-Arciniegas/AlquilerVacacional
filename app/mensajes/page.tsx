import { redirect } from 'next/navigation';
import { getAuthenticatedUser } from '@/app/lib/messaging';
import InboxClient from './inbox-client';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Mensajes',
};

export default async function MensajesPage({
  searchParams,
}: {
  searchParams?: Promise<{ c?: string }>;
}) {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect('/login?callbackUrl=/mensajes');
  }

  const resolvedSearchParams = (await searchParams) || {};
  const initialConversationId = resolvedSearchParams.c || null;

  return (
    <InboxClient
      currentUserId={user.id}
      currentUserName={user.name}
      initialConversationId={initialConversationId}
    />
  );
}
