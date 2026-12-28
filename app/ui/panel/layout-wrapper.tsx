import { auth } from '@/auth';
import { fetchUserProfile } from '@/app/lib/data';
import LayoutWrapperClient from '@/app/ui/panel/layout-wrapper-client';

export default async function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const session = await auth();
  let currentUser = session?.user ?? null;

  if (session?.user) {
    const sessionId = (session.user as { id?: string }).id ?? null;
    const dbProfile = await fetchUserProfile(sessionId, session.user.email);
    if (dbProfile) {
      currentUser = {
        ...session.user,
        name: dbProfile.name,
        email: dbProfile.email,
        role: dbProfile.role,
      } as typeof session.user;
    }
  }

  return <LayoutWrapperClient user={currentUser}>{children}</LayoutWrapperClient>;
}

