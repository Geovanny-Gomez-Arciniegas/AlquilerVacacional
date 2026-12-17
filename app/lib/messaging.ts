import { sql } from '@vercel/postgres';
import { auth } from '@/auth';

let messagingSchemaPromise: Promise<void> | null = null;

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function ensureMessagingSchema(): Promise<void> {
  if (messagingSchemaPromise) {
    return messagingSchemaPromise;
  }

  messagingSchemaPromise = (async () => {
    try {
      await sql`
        CREATE TABLE IF NOT EXISTS conversations (
          id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
          property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
          guest_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          host_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
          last_message_preview VARCHAR(240),
          last_message_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          guest_last_read_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          host_last_read_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT uq_conversation_property_guest UNIQUE (property_id, guest_id)
        )
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_conversations_guest_last
          ON conversations (guest_id, last_message_at DESC)
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_conversations_host_last
          ON conversations (host_id, last_message_at DESC)
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS messages (
          id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
          conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
          sender_id UUID REFERENCES users(id) ON DELETE SET NULL,
          message_type VARCHAR(20) NOT NULL DEFAULT 'text',
          body TEXT NOT NULL,
          was_redacted BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
          ON messages (conversation_id, created_at ASC)
      `;
    } catch (error) {
      messagingSchemaPromise = null;
      throw error;
    }
  })();

  return messagingSchemaPromise;
}

export async function getAuthenticatedUser(): Promise<{
  id: string;
  name: string;
  email: string;
  role: string;
} | null> {
  const session = await auth();
  if (!session?.user) return null;

  let userId = String((session.user as any).id || '');
  const email = String(session.user.email || '').trim().toLowerCase();

  if (!UUID_REGEX.test(userId) && email) {
    const res = await sql`
      SELECT id, name, email, role FROM users WHERE LOWER(email) = ${email} LIMIT 1
    `;
    if (res.rows.length > 0) {
      return {
        id: String(res.rows[0].id),
        name: String(res.rows[0].name || session.user.name || 'Usuario'),
        email: String(res.rows[0].email || email),
        role: String(res.rows[0].role || 'guest'),
      };
    }
    return null;
  }

  if (!UUID_REGEX.test(userId)) return null;

  return {
    id: userId,
    name: String(session.user.name || 'Usuario'),
    email,
    role: String((session.user as any).role || 'guest'),
  };
}

/**
 * Estándar de Trust & Safety (Airbnb / Booking.com):
 * Antes de que exista una reserva confirmada, oculta teléfonos, correos electrónicos
 * y enlaces externos/WhatsApp para prevenir estafas o desvío de pagos fuera de la plataforma.
 * Una vez confirmada la reserva, permite compartir cualquier dato de coordinación libremente.
 */
export function sanitizeMessageForTrustAndSafety(
  rawBody: string,
  hasConfirmedBooking: boolean
): { body: string; wasRedacted: boolean } {
  const clean = rawBody.trim().slice(0, 2000);
  if (hasConfirmedBooking) {
    return { body: clean, wasRedacted: false };
  }

  let redacted = false;
  let result = clean;

  // 1. Correos electrónicos
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi;
  if (emailRegex.test(result)) {
    redacted = true;
    result = result.replace(emailRegex, '[correo oculto hasta confirmar reserva]');
  }

  // 2. Enlaces externos, WhatsApp, redes sociales
  const urlRegex =
    /(?:https?:\/\/|www\.)[^\s]+|(?:wa\.me|whatsapp\.com|t\.me|instagram\.com|facebook\.com|bit\.ly)\/[^\s]*/gi;
  if (urlRegex.test(result)) {
    redacted = true;
    result = result.replace(urlRegex, '[enlace oculto hasta confirmar reserva]');
  }

  // 3. Teléfonos (ej. +57 300 123 4567, 300-123-4567, 3001234567) — evita tocar precios cortos o fechas
  const phoneRegex = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?){2}\d{4}\b/g;
  if (phoneRegex.test(result)) {
    redacted = true;
    result = result.replace(phoneRegex, '[teléfono oculto hasta confirmar reserva]');
  }

  return { body: result, wasRedacted: redacted };
}

/**
 * Crea o actualiza una conversación vinculada a una reserva e inserta un evento del sistema
 * (ej. "Reserva confirmada" o "Reserva cancelada"), igual que el historial de Airbnb.
 */
export async function recordBookingSystemMessage(params: {
  propertyId: string;
  guestId: string;
  bookingId: string;
  systemText: string;
}): Promise<void> {
  try {
    await ensureMessagingSchema();

    const propRes = await sql`
      SELECT host_id FROM properties WHERE id = ${params.propertyId} LIMIT 1
    `;
    if (propRes.rows.length === 0) return;

    const hostId = String(propRes.rows[0].host_id);
    if (!UUID_REGEX.test(hostId) || !UUID_REGEX.test(params.guestId)) return;

    const preview = params.systemText.slice(0, 220);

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
        ${params.propertyId},
        ${params.guestId},
        ${hostId},
        ${params.bookingId},
        ${preview},
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP - INTERVAL '1 second'
      )
      ON CONFLICT (property_id, guest_id)
      DO UPDATE SET
        booking_id = EXCLUDED.booking_id,
        last_message_preview = EXCLUDED.last_message_preview,
        last_message_at = CURRENT_TIMESTAMP
      RETURNING id
    `;

    const conversationId = String(convRes.rows[0].id);

    await sql`
      INSERT INTO messages (conversation_id, sender_id, message_type, body, was_redacted)
      VALUES (${conversationId}, NULL, 'system', ${params.systemText}, FALSE)
    `;
  } catch (error) {
    // Nunca romper el flujo principal de reserva si el evento de mensajería falla
    console.warn('No se pudo registrar evento de reserva en mensajería:', error);
  }
}

export const HOST_QUICK_REPLIES = [
  {
    id: 'welcome',
    label: '👋 Bienvenida',
    text: '¡Hola! Gracias por tu interés en nuestro alojamiento. Con gusto respondo cualquier duda que tengas sobre fechas, ubicación o servicios incluidos.',
  },
  {
    id: 'checkin',
    label: '🔑 Check-in y llegada',
    text: 'El check-in es a partir de las 3:00 PM y el check-out hasta las 11:00 AM. Un día antes de tu llegada te enviaremos las instrucciones exactas de acceso y recepción.',
  },
  {
    id: 'available',
    label: '✅ Fechas disponibles',
    text: '¡Sí! Las fechas que consultas están disponibles en este momento. Puedes completar tu reserva directamente desde la página del alojamiento para asegurar la tarifa.',
  },
  {
    id: 'local-tips',
    label: '🌴 Recomendaciones',
    text: 'Estamos ubicados en una zona muy segura y cerca de excelentes restaurantes, supermercados y playas. Cuando confirmes tu estadía te compartimos nuestra guía local de Santa Marta.',
  },
];

export const GUEST_STARTER_PROMPTS = [
  'Hola, ¿el alojamiento está disponible para las fechas que busco?',
  'Hola, ¿cuentan con parqueadero y WiFi de alta velocidad para teletrabajo?',
  'Hola, ¿es posible coordinar un check-in anticipado o guardar equipaje?',
  'Hola, ¿qué servicios adicionales o planes especiales ofrecen?',
];
