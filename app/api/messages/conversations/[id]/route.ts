import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import {
  ensureMessagingSchema,
  getAuthenticatedUser,
  sanitizeMessageForTrustAndSafety,
  UUID_REGEX,
} from '@/app/lib/messaging';
import { ChatMessage } from '@/app/lib/definitions';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Debes iniciar sesión.' }, { status: 401 });
    }

    const { id: conversationId } = await params;
    if (!UUID_REGEX.test(conversationId)) {
      return NextResponse.json({ error: 'Conversación inválida.' }, { status: 400 });
    }

    await ensureMessagingSchema();

    const convRes = await sql`
      SELECT
        c.id,
        c.property_id,
        c.guest_id,
        c.host_id,
        c.guest_last_read_at,
        c.host_last_read_at,
        EXISTS (
          SELECT 1
          FROM bookings bc
          WHERE bc.property_id = c.property_id
            AND bc.guest_id = c.guest_id
            AND bc.status = 'confirmed'
        ) AS has_confirmed_booking
      FROM conversations c
      WHERE c.id = ${conversationId}
        AND (c.guest_id = ${user.id} OR c.host_id = ${user.id})
      LIMIT 1
    `;

    if (convRes.rows.length === 0) {
      return NextResponse.json({ error: 'Conversación no encontrada.' }, { status: 404 });
    }

    const conv = convRes.rows[0];
    const isGuest = String(conv.guest_id) === user.id;

    // Marcar conversación como leída para el participante actual
    if (isGuest) {
      await sql`
        UPDATE conversations
        SET guest_last_read_at = CURRENT_TIMESTAMP
        WHERE id = ${conversationId}
      `;
    } else {
      await sql`
        UPDATE conversations
        SET host_last_read_at = CURRENT_TIMESTAMP
        WHERE id = ${conversationId}
      `;
    }

    const messagesRes = await sql`
      SELECT
        m.id,
        m.conversation_id,
        m.sender_id,
        u.name AS sender_name,
        m.message_type,
        m.body,
        m.was_redacted,
        m.created_at
      FROM messages m
      LEFT JOIN users u ON u.id = m.sender_id
      WHERE m.conversation_id = ${conversationId}
      ORDER BY m.created_at ASC
      LIMIT 250
    `;

    const messages: ChatMessage[] = messagesRes.rows.map((row) => ({
      id: String(row.id),
      conversation_id: String(row.conversation_id),
      sender_id: row.sender_id ? String(row.sender_id) : null,
      sender_name: row.sender_name ? String(row.sender_name) : null,
      message_type: (row.message_type === 'system' ? 'system' : 'text') as ChatMessage['message_type'],
      body: String(row.body),
      was_redacted: Boolean(row.was_redacted),
      created_at: row.created_at
        ? new Date(row.created_at).toISOString()
        : new Date().toISOString(),
    }));

    const counterpartyLastReadAt = isGuest
      ? conv.host_last_read_at
      : conv.guest_last_read_at;

    return NextResponse.json(
      {
        conversationId,
        currentUserId: user.id,
        viewerRole: isGuest ? 'guest' : 'host',
        hasConfirmedBooking: Boolean(conv.has_confirmed_booking),
        counterpartyLastReadAt: counterpartyLastReadAt
          ? new Date(counterpartyLastReadAt).toISOString()
          : null,
        messages,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Error en GET /api/messages/conversations/[id]:', error);
    return NextResponse.json(
      { error: 'No se pudieron cargar los mensajes.' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Debes iniciar sesión.' }, { status: 401 });
    }

    const { id: conversationId } = await params;
    if (!UUID_REGEX.test(conversationId)) {
      return NextResponse.json({ error: 'Conversación inválida.' }, { status: 400 });
    }

    const payload = await request.json().catch(() => null);
    const rawText = String(payload?.body || '').trim();
    if (!rawText) {
      return NextResponse.json({ error: 'El mensaje no puede estar vacío.' }, { status: 400 });
    }

    await ensureMessagingSchema();

    const convRes = await sql`
      SELECT
        c.id,
        c.property_id,
        c.guest_id,
        c.host_id,
        EXISTS (
          SELECT 1
          FROM bookings bc
          WHERE bc.property_id = c.property_id
            AND bc.guest_id = c.guest_id
            AND bc.status = 'confirmed'
        ) AS has_confirmed_booking
      FROM conversations c
      WHERE c.id = ${conversationId}
        AND (c.guest_id = ${user.id} OR c.host_id = ${user.id})
      LIMIT 1
    `;

    if (convRes.rows.length === 0) {
      return NextResponse.json(
        { error: 'No tienes acceso a esta conversación.' },
        { status: 403 }
      );
    }

    const conv = convRes.rows[0];
    const isGuest = String(conv.guest_id) === user.id;
    const hasConfirmedBooking = Boolean(conv.has_confirmed_booking);

    const { body, wasRedacted } = sanitizeMessageForTrustAndSafety(
      rawText,
      hasConfirmedBooking
    );

    const inserted = await sql`
      INSERT INTO messages (conversation_id, sender_id, message_type, body, was_redacted)
      VALUES (${conversationId}, ${user.id}, 'text', ${body}, ${wasRedacted})
      RETURNING id, created_at
    `;

    const preview = body.slice(0, 220);

    if (isGuest) {
      await sql`
        UPDATE conversations
        SET
          last_message_preview = ${preview},
          last_message_at = CURRENT_TIMESTAMP,
          guest_last_read_at = CURRENT_TIMESTAMP
        WHERE id = ${conversationId}
      `;
    } else {
      await sql`
        UPDATE conversations
        SET
          last_message_preview = ${preview},
          last_message_at = CURRENT_TIMESTAMP,
          host_last_read_at = CURRENT_TIMESTAMP
        WHERE id = ${conversationId}
      `;
    }

    const message: ChatMessage = {
      id: String(inserted.rows[0].id),
      conversation_id: conversationId,
      sender_id: user.id,
      sender_name: user.name,
      message_type: 'text',
      body,
      was_redacted: wasRedacted,
      created_at: inserted.rows[0].created_at
        ? new Date(inserted.rows[0].created_at).toISOString()
        : new Date().toISOString(),
    };

    return NextResponse.json({ message, wasRedacted }, { status: 201 });
  } catch (error) {
    console.error('Error en POST /api/messages/conversations/[id]:', error);
    return NextResponse.json(
      { error: 'No se pudo enviar el mensaje.' },
      { status: 500 }
    );
  }
}
