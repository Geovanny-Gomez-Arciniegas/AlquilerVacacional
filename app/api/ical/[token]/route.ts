import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { ensureDynamicPricingSchema } from '@/app/lib/pricing-schema';
import { generateIcalFeed } from '@/app/lib/ical';

export const dynamic = 'force-dynamic';

const TOKEN_REGEX = /^[a-f0-9]{16,64}$/i;

function formatSqlDateOnly(value: unknown): string {
  if (!value) return '';
  if (value instanceof Date) {
    const year = value.getUTCFullYear();
    const month = String(value.getUTCMonth() + 1).padStart(2, '0');
    const day = String(value.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return String(value).split('T')[0];
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token: rawToken } = await params;
  const cleanToken = (rawToken || '').replace(/\.ics$/i, '').trim();

  if (!TOKEN_REGEX.test(cleanToken)) {
    return NextResponse.json({ error: 'Token de calendario inválido.' }, { status: 400 });
  }

  try {
    await ensureDynamicPricingSchema();

    const unitRes = await sql`
      SELECT id, name
      FROM inventory_units
      WHERE ical_token = ${cleanToken}
      LIMIT 1
    `;

    if (unitRes.rows.length === 0) {
      return NextResponse.json({ error: 'Calendario no encontrado.' }, { status: 404 });
    }

    const unitId = String(unitRes.rows[0].id);
    const unitName = String(unitRes.rows[0].name || 'Alojamiento EcoBooking');

    // Exportar SOLO reservas propias de EcoBooking + bloqueos manuales del anfitrión
    // (nunca re-exportar external_calendar_events para evitar bucles infinitos con Airbnb/Booking)
    const [bookingsRes, blocksRes] = await Promise.all([
      sql`
        SELECT DISTINCT b.id, b.start_date, b.end_date
        FROM bookings b
        LEFT JOIN properties p ON p.id = b.property_id
        WHERE b.status != 'cancelled'
          AND b.end_date >= CURRENT_DATE - INTERVAL '30 days'
          AND (b.inventory_unit_id = ${unitId} OR p.inventory_unit_id = ${unitId})
        ORDER BY b.start_date ASC
      `,
      sql`
        SELECT DISTINCT c.calendar_date
        FROM property_calendar_days c
        INNER JOIN properties p ON p.id = c.property_id
        WHERE p.inventory_unit_id = ${unitId}
          AND c.status IN ('blocked', 'hold')
          AND c.calendar_date >= CURRENT_DATE - INTERVAL '7 days'
        ORDER BY c.calendar_date ASC
      `,
    ]);

    const bookings = bookingsRes.rows.map((row) => ({
      id: String(row.id),
      startDate: formatSqlDateOnly(row.start_date),
      endDate: formatSqlDateOnly(row.end_date),
    }));

    const manualBlockedDates = blocksRes.rows.map((row) =>
      formatSqlDateOnly(row.calendar_date)
    );

    const icsBody = generateIcalFeed({
      unitId,
      unitName,
      bookings,
      manualBlockedDates,
    });

    return new NextResponse(icsBody, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'inline; filename="ecobooking-calendar.ics"',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });
  } catch (error) {
    console.error('Error en GET /api/ical/[token]:', error);
    return NextResponse.json(
      { error: 'No se pudo generar el calendario iCal.' },
      { status: 500 }
    );
  }
}
