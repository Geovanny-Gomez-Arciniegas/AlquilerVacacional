import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import {
  ensureMessagingSchema,
  getAuthenticatedUser,
  sanitizeMessageForTrustAndSafety,
  UUID_REGEX,
} from '@/app/lib/messaging';
import { ConversationSummary } from '@/app/lib/definitions';

export const dynamic = 'force-dynamic';

function formatSqlDateOnly(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) {
    const y = value.getUTCFullYear();
    const m = String(value.getUTCMonth() + 1).padStart(2, '0');
    const d = String(value.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(value).split('T')[0];
}

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Debes iniciar sesión.' }, { status: 401 });
    }

    await ensureMessagingSchema();

    const rowsRes = await sql`
      SELECT
        c.id,
        c.property_id,
        p.title AS property_title,
        p.city AS property_city,
        p.price_per_night AS property_price,
        (
          SELECT i.url
          FROM images i
          WHERE i.property_id = p.id
          ORDER BY i.is_primary DESC, i.display_order ASC, i.created_at ASC
          LIMIT 1
        ) AS property_image,
        c.guest_id,
        ug.name AS guest_name,
        c.host_id,
        uh.name AS host_name,
        c.booking_id,
        b.status AS booking_status,
        b.start_date AS booking_start_date,
        b.end_date AS booking_end_date,
        b.total_price AS booking_total_price,
        EXISTS (
          SELECT 1
          FROM bookings bc
          WHERE bc.property_id = c.property_id
            AND bc.guest_id = c.guest_id
            AND bc.status = 'confirmed'
        ) AS has_confirmed_booking,
        c.last_message_preview,
        c.last_message_at,
        c.guest_last_read_at,
        c.host_last_read_at,
        (
          SELECT COUNT(m.id)::int
          FROM messages m
          WHERE m.conversation_id = c.id
            AND m.message_type = 'text'
            AND m.sender_id IS NOT NULL
            AND m.sender_id != ${user.id}
            AND m.created_at > CASE
              WHEN c.guest_id = ${user.id} THEN c.guest_last_read_at
              ELSE c.host_last_read_at
            END
        ) AS unread_count
      FROM conversations c
      INNER JOIN properties p ON p.id = c.property_id
      INNER JOIN users ug ON ug.id = c.guest_id
      INNER JOIN users uh ON uh.id = c.host_id
      LEFT JOIN bookings b ON b.id = COALESCE(
        c.booking_id,
        (
          SELECT lb.id
          FROM bookings lb
          WHERE lb.property_id = c.property_id AND lb.guest_id = c.guest_id
          ORDER BY (lb.status = 'confirmed') DESC, lb.created_at DESC
          LIMIT 1
        )
      )
      WHERE c.guest_id = ${user.id} OR c.host_id = ${user.id}
      ORDER BY c.last_message_at DESC
    `;

    const conversations: ConversationSummary[] = rowsRes.rows.map((row) => {
      const isGuest = String(row.guest_id) === user.id;
      const counterpartyRead = isGuest ? row.host_last_read_at : row.guest_last_read_at;

      return {
        id: String(row.id),
        property_id: String(row.property_id),
        property_title: String(row.property_title || 'Alojamiento'),
        property_city: String(row.property_city || ''),
        property_price: Number(row.property_price) || 0,
        property_image: row.property_image ? String(row.property_image) : null,
        guest_id: String(row.guest_id),
        guest_name: String(row.guest_name || 'Huésped'),
        host_id: String(row.host_id),
        host_name: String(row.host_name || 'Anfitrión'),
        booking_id: row.booking_id ? String(row.booking_id) : null,
        booking_status: row.booking_status ? (String(row.booking_status) as any) : null,
        booking_start_date: formatSqlDateOnly(row.booking_start_date),
        booking_end_date: formatSqlDateOnly(row.booking_end_date),
        booking_total_price:
          row.booking_total_price !== null && row.booking_total_price !== undefined
            ? Number(row.booking_total_price)
            : null,
        has_confirmed_booking: Boolean(row.has_confirmed_booking),
        last_message_preview: row.last_message_preview ? String(row.last_message_preview) : null,
        last_message_at: row.last_message_at
          ? new Date(row.last_message_at).toISOString()
          : new Date().toISOString(),
        unread_count: Number(row.unread_count) || 0,
        counterparty_last_read_at: counterpartyRead
          ? new Date(counterpartyRead).toISOString()
          : null,
        viewer_role: isGuest ? 'guest' : 'host',
      };
    });

    const totalUnread = conversations.reduce((sum, c) => sum + c.unread_count, 0);

    return NextResponse.json(
      { conversations, totalUnread, currentUserId: user.id },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Error en GET /api/messages/conversations:', error);
    return NextResponse.json(
      { error: 'No se pudieron cargar las conversaciones.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Debes iniciar sesión para enviar mensajes.' },
        { status: 401 }
      );
    }

    await ensureMessagingSchema();

    const body = await request.json().catch(() => null);
    const propertyId = String(body?.propertyId || '').trim();
    const requestedGuestId = String(body?.guestId || '').trim();
    const requestedBookingId = String(body?.bookingId || '').trim();
    const initialMessage = String(body?.initialMessage || '').trim();

    if (!UUID_REGEX.test(propertyId)) {
      return NextResponse.json({ error: 'Alojamiento inválido.' }, { status: 400 });
    }

    const propRes = await sql`
      SELECT id, host_id, title FROM properties WHERE id = ${propertyId} LIMIT 1
    `;
    if (propRes.rows.length === 0) {
      return NextResponse.json({ error: 'Alojamiento no encontrado.' }, { status: 404 });
    }

    const hostId = String(propRes.rows[0].host_id);
    let guestId = user.id;

    // Si quien inicia el chat es el anfitrión (o admin) desde una reserva, usar el guestId del huésped
    if (user.id === hostId || user.role === 'admin') {
      if (UUID_REGEX.test(requestedGuestId) && requestedGuestId !== hostId) {
        guestId = requestedGuestId;
      } else {
        return NextResponse.json(
          { error: 'No puedes enviarte mensajes a ti mismo como anfitrión de este alojamiento.' },
          { status: 400 }
        );
      }
    }

    const validBookingId = UUID_REGEX.test(requestedBookingId) ? requestedBookingId : null;

    // Verificar si ya existe una reserva confirmada para este huésped y alojamiento
    const confirmedRes = await sql`
      SELECT id
      FROM bookings
      WHERE property_id = ${propertyId}
        AND guest_id = ${guestId}
        AND status = 'confirmed'
      ORDER BY created_at DESC
      LIMIT 1
    `;
    const hasConfirmedBooking = confirmedRes.rows.length > 0;
    const linkedBookingId =
      validBookingId || (confirmedRes.rows[0]?.id ? String(confirmedRes.rows[0].id) : null);

    let sanitized = { body: '', wasRedacted: false };
    if (initialMessage) {
      sanitized = sanitizeMessageForTrustAndSafety(initialMessage, hasConfirmedBooking);
    }

    const preview = sanitized.body ? sanitized.body.slice(0, 220) : null;

    const convRes = await sql`
      INSERT INTO conversations (
        property_id,
        guest_id,
        host_id,
        booking_id,
        last_message_preview,
        last_message_at,
        guest_last_read_at,
        host_last_read_at
      )
      VALUES (
        ${propertyId},
        ${guestId},
        ${hostId},
        ${linkedBookingId},
        ${preview},
        CURRENT_TIMESTAMP,
        CASE WHEN ${user.id} = ${guestId} THEN CURRENT_TIMESTAMP ELSE CURRENT_TIMESTAMP - INTERVAL '1 second' END,
        CASE WHEN ${user.id} = ${hostId} THEN CURRENT_TIMESTAMP ELSE CURRENT_TIMESTAMP - INTERVAL '1 second' END
      )
      ON CONFLICT (property_id, guest_id)
      DO UPDATE SET
        booking_id = COALESCE(EXCLUDED.booking_id, conversations.booking_id),
        last_message_preview = COALESCE(EXCLUDED.last_message_preview, conversations.last_message_preview),
        last_message_at = CASE
          WHEN EXCLUDED.last_message_preview IS NOT NULL THEN CURRENT_TIMESTAMP
          ELSE conversations.last_message_at
        END
      RETURNING id
    `;

    const conversationId = String(convRes.rows[0].id);

    if (sanitized.body) {
      await sql`
        INSERT INTO messages (conversation_id, sender_id, message_type, body, was_redacted)
        VALUES (${conversationId}, ${user.id}, 'text', ${sanitized.body}, ${sanitized.wasRedacted})
      `;

      if (user.id === guestId) {
        await sql`
          UPDATE conversations SET guest_last_read_at = CURRENT_TIMESTAMP WHERE id = ${conversationId}
        `;
      } else {
        await sql`
          UPDATE conversations SET host_last_read_at = CURRENT_TIMESTAMP WHERE id = ${conversationId}
        `;
      }
    }

    return NextResponse.json(
      {
        conversationId,
        wasRedacted: sanitized.wasRedacted,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error en POST /api/messages/conversations:', error);
    return NextResponse.json(
      { error: 'No se pudo iniciar la conversación.' },
      { status: 500 }
    );
  }
}
