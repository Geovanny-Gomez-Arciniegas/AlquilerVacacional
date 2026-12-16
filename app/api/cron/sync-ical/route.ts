import { NextResponse } from 'next/server';
import { syncAllExternalCalendars } from '@/app/lib/ical';

export const dynamic = 'force-dynamic';

/**
 * Endpoint para sincronización periódica automática de calendarios externos (Airbnb, Booking, Vrbo, etc.).
 * Configura CRON_SECRET en .env / Vercel Environment Variables y llama a:
 *   GET /api/cron/sync-ical con header `Authorization: Bearer <CRON_SECRET>`
 */
export async function GET(request: Request) {
  const expectedSecret = (process.env.CRON_SECRET || '').trim();

  if (expectedSecret) {
    const authHeader = request.headers.get('authorization') || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const url = new URL(request.url);
    const querySecret = (url.searchParams.get('secret') || '').trim();

    if (bearer !== expectedSecret && querySecret !== expectedSecret) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
    }
  }

  try {
    const summary = await syncAllExternalCalendars();
    return NextResponse.json(
      {
        ok: true,
        syncedAt: new Date().toISOString(),
        ...summary,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  } catch (error: any) {
    console.error('Error en GET /api/cron/sync-ical:', error);
    return NextResponse.json(
      { ok: false, error: error?.message || 'Error al sincronizar calendarios.' },
      { status: 500 }
    );
  }
}
