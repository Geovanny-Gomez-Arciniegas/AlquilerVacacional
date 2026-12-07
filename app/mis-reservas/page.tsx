import { fetchGuestBookings } from '@/app/lib/data';
import { FormattedBooking, BookingStatus } from '@/app/lib/definitions';
import { sql } from '@vercel/postgres';
import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import GuestBookingsClient from './guest-bookings-client';

export const dynamic = 'force-dynamic';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toSafeIsoString(value: unknown): string {
  if (!value) return new Date().toISOString();
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

export default async function MisReservasPage() {
  const session = await auth();

  if (!session?.user) {
    redirect('/login?callbackUrl=/mis-reservas');
  }

  let guestId = String((session.user as any).id || '');
  let hasError = false;
  let safeBookings: FormattedBooking[] = [];

  try {
    if (!UUID_REGEX.test(guestId) && session.user.email) {
      const userResult = await sql`SELECT id FROM users WHERE email = ${session.user.email} LIMIT 1`;
      if (userResult.rows.length > 0) {
        guestId = String(userResult.rows[0].id);
      }
    }

    if (UUID_REGEX.test(guestId)) {
      const bookings = await fetchGuestBookings(guestId);

      // Asegurar que todos los campos sean serializables y con tipos válidos
      safeBookings = bookings.map((b) => ({
        id: String(b.id),
        property_id: String(b.property_id || ''),
        guest_id: String(b.guest_id || guestId),
        start_date: toSafeIsoString(b.start_date),
        end_date: toSafeIsoString(b.end_date),
        total_price: Number(b.total_price) || 0,
        status: (b.status || 'confirmed') as BookingStatus,
        created_at: toSafeIsoString(b.created_at),
        property_title: String(b.property_title || 'Alojamiento'),
        property_city: String(b.property_city || ''),
        guest_name: String(b.guest_name || session.user?.name || ''),
        guest_email: String(b.guest_email || session.user?.email || ''),
        property_image: b.property_image ? String(b.property_image) : undefined,
      }));
    }
  } catch (error) {
    console.error('Error loading /mis-reservas:', error);
    hasError = true;
  }

  if (hasError) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-rose-50 border border-rose-200 rounded-3xl p-8 text-center space-y-4 shadow-sm">
        <h2 className="text-xl font-extrabold text-slate-800">No pudimos cargar tus reservas</h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Ocurrió un problema temporal al consultar tus reservas. Por favor, recarga la página o inténtalo de nuevo en unos momentos.
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link
            href="/mis-reservas"
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors"
          >
            Reintentar
          </Link>
          <Link
            href="/"
            className="px-5 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-colors"
          >
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  return <GuestBookingsClient bookings={safeBookings} />;
}
