import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { fetchUserProfile } from '@/app/lib/data';
import ProfileClient from './profile-client';

export const metadata: Metadata = {
  title: 'Mi Perfil y Seguridad',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user) {
    redirect('/login?callbackUrl=/perfil');
  }

  const sessionUserId = (session.user as { id?: string }).id ?? null;
  const profile = await fetchUserProfile(sessionUserId, session.user.email);

  if (!profile) {
    redirect('/login?callbackUrl=/perfil');
  }

  return (
    <ProfileClient
      initialProfile={{
        id: String(profile.id),
        name: String(profile.name || ''),
        email: String(profile.email || ''),
        role: profile.role,
        phone: profile.phone ?? null,
        phone_country: profile.phone_country ?? '+57',
        display_name: profile.display_name ?? null,
        bio: profile.bio ?? null,
        allow_public_whatsapp: Boolean(profile.allow_public_whatsapp),
      }}
    />
  );
}
