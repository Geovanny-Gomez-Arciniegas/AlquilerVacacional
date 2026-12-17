import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { ensureMessagingSchema, getAuthenticatedUser } from '@/app/lib/messaging';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ unreadCount: 0 }, { status: 200 });
    }

    await ensureMessagingSchema();

    const res = await sql`
      SELECT COUNT(m.id)::int AS unread_count
      FROM messages m
      INNER JOIN conversations c ON c.id = m.conversation_id
      WHERE (c.guest_id = ${user.id} OR c.host_id = ${user.id})
        AND m.message_type = 'text'
        AND m.sender_id IS NOT NULL
        AND m.sender_id != ${user.id}
        AND (
          (c.guest_id = ${user.id} AND m.created_at > c.guest_last_read_at)
          OR
          (c.host_id = ${user.id} AND m.created_at > c.host_last_read_at)
        )
    `;

    return NextResponse.json(
      { unreadCount: Number(res.rows[0]?.unread_count) || 0 },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Error en GET /api/messages/unread:', error);
    return NextResponse.json({ unreadCount: 0 }, { status: 200 });
  }
}
