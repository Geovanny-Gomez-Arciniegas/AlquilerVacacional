import { fetchHostProperties, fetchHostStats, fetchUserProfile } from '@/app/lib/data';
import DashboardClient from './dashboard-client';
import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { sql } from '@vercel/postgres';

export default async function HostDashboardPage() {
  const session = await auth();
  
  if (!session?.user) {
    redirect('/login');
  }

  let hostId = (session.user as any).id;
  
  // Si por alguna razón el ID no está en la sesión (sesión antigua), lo buscamos por email
  if (!hostId && session.user.email) {
    const userResult = await sql`SELECT id FROM users WHERE email = ${session.user.email}`;
    hostId = userResult.rows[0]?.id;
  }

  if (!hostId) {
    throw new Error('Host ID not found');
  }

  const [properties, stats, hostProfile] = await Promise.all([
    fetchHostProperties(hostId),
    fetchHostStats(hostId),
    fetchUserProfile(hostId, session.user.email),
  ]);

  const hostHasPhone = Boolean(hostProfile?.phone && String(hostProfile.phone).trim());

  const safeStats = {
    ...stats,
    totalGrossEarnings: Number(stats.totalGrossEarnings) || 0,
    totalPlatformFees: Number(stats.totalPlatformFees) || 0,
    totalEarnings: Number(stats.totalEarnings) || 0,
    bookingsList: stats.bookingsList.map((b: any) => ({
      id: String(b.id),
      property_id: String(b.property_id || ''),
      guest_id: String(b.guest_id || ''),
      property_title: String(b.property_title),
      guest_name: String(b.guest_name),
      guest_phone: b.guest_phone ? String(b.guest_phone) : null,
      start_date: new Date(b.start_date).toISOString(),
      end_date: new Date(b.end_date).toISOString(),
      total_price: Number(b.total_price) || 0,
      cleaning_fee: Number(b.cleaning_fee) || 0,
      platform_fee: Number(b.platform_fee) || 0,
      host_payout: Number(b.host_payout) || 0,
      status: String(b.status),
    })),
  };

  return (
    <DashboardClient
      properties={properties}
      stats={safeStats}
      hostId={hostId}
      hostHasPhone={hostHasPhone}
    />
  );
}
