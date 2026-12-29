import { sql } from '@vercel/postgres';
import { DEFAULT_PROMO_HOST_PHONE } from './phone';

let userProfileSchemaReady: Promise<void> | null = null;

/**
 * Garantiza de forma idempotente y sin pérdida de datos que la tabla `users`
 * tenga las columnas de perfil, teléfono/WhatsApp y configuración pública.
 */
export async function ensureUserProfileSchema(): Promise<void> {
  if (!userProfileSchemaReady) {
    userProfileSchemaReady = (async () => {
      try {
        await sql`
          ALTER TABLE users
          ADD COLUMN IF NOT EXISTS phone VARCHAR(30),
          ADD COLUMN IF NOT EXISTS phone_country VARCHAR(10) DEFAULT '+57',
          ADD COLUMN IF NOT EXISTS display_name VARCHAR(150),
          ADD COLUMN IF NOT EXISTS bio TEXT,
          ADD COLUMN IF NOT EXISTS allow_public_whatsapp BOOLEAN DEFAULT FALSE,
          ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW()
        `;

        // Inicializar una sola vez el teléfono y modo promocional para Geovanny Gómez si aún no tiene teléfono guardado
        await sql`
          UPDATE users
          SET
            phone = ${DEFAULT_PROMO_HOST_PHONE},
            phone_country = '+57',
            allow_public_whatsapp = TRUE
          WHERE phone IS NULL
            AND LOWER(TRANSLATE(name, 'áéíóúÁÉÍÓÚ', 'aeiouAEIOU')) LIKE '%geovanny gomez%'
        `;
      } catch (err) {
        userProfileSchemaReady = null;
        console.error('Error initializing user profile schema:', err);
        throw err;
      }
    })();
  }
  return userProfileSchemaReady;
}
