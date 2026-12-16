import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { auth } from '@/auth';
import { fetchPropertyPricingBundle } from '@/app/lib/data';

async function isPropertyManager(hostIdFromBundle?: string): Promise<boolean> {
  const session = await auth();
  if (!session?.user) return false;
  const role = (session.user as any).role;
  if (role === 'admin') return true;
  if (!hostIdFromBundle) return false;

  let userId = String((session.user as any).id || '');
  if (!userId && session.user.email) {
    const userRes = await sql`SELECT id FROM users WHERE email = ${session.user.email} LIMIT 1`;
    userId = String(userRes.rows[0]?.id || '');
  }
  return Boolean(userId && userId === hostIdFromBundle);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const bundle = await fetchPropertyPricingBundle(id, { throwOnError: true });

    if (!bundle) {
      return NextResponse.json(
        { error: 'Alojamiento no encontrado.' },
        { status: 404 }
      );
    }

    const isManager = await isPropertyManager(bundle.hostId);
    const { hostId: _hiddenHostId, ...cleanBundle } = bundle;

    const safePayload = isManager
      ? cleanBundle
      : {
          ...cleanBundle,
          icalToken: null,
          externalCalendars: [],
          bookedRanges: cleanBundle.bookedRanges.map((r) => ({
            start_date: r.start_date,
            end_date: r.end_date,
          })),
        };

    return NextResponse.json(safePayload, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Error en GET /api/properties/[id]/calendar:', error);
    return NextResponse.json(
      { error: 'No se pudo conectar temporalmente con la base de datos. Intenta de nuevo en unos segundos.' },
      { status: 503 }
    );
  }
}
