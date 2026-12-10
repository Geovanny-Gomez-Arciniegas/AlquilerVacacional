const { sql } = require('@vercel/postgres');

async function migrate() {
  console.log('Iniciando migración de precios dinámicos por fecha...');

  await sql`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`;

  // 1. Extender tabla properties con piso, techo, precio fin de semana y estadía mínima
  await sql`
    ALTER TABLE properties
      ADD COLUMN IF NOT EXISTS weekend_price DECIMAL(10, 2),
      ADD COLUMN IF NOT EXISTS min_price_floor DECIMAL(10, 2),
      ADD COLUMN IF NOT EXISTS max_price_ceiling DECIMAL(10, 2),
      ADD COLUMN IF NOT EXISTS min_nights_default INT NOT NULL DEFAULT 1,
      ADD COLUMN IF NOT EXISTS timezone VARCHAR(50) NOT NULL DEFAULT 'America/Bogota'
  `;
  console.log('✓ Columnas agregadas a properties');

  // 2. Tabla dispersa de excepciones por fecha (calendario del anfitrión)
  await sql`
    CREATE TABLE IF NOT EXISTS property_calendar_days (
      id BIGSERIAL PRIMARY KEY,
      property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      calendar_date DATE NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'available',
      custom_price DECIMAL(10, 2),
      min_stay INT,
      note VARCHAR(120),
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT uq_property_calendar_date UNIQUE (property_id, calendar_date)
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_calendar_prop_date
      ON property_calendar_days (property_id, calendar_date)
      INCLUDE (status, custom_price, min_stay)
  `;
  console.log('✓ Tabla property_calendar_days e índice creados');

  // 3. Tabla de reglas declarativas de precio (temporada, estadía larga, last-minute, etc.)
  await sql`
    CREATE TABLE IF NOT EXISTS pricing_rules (
      id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
      property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      rule_type VARCHAR(40) NOT NULL,
      name VARCHAR(120) NOT NULL,
      start_date DATE,
      end_date DATE,
      adjustment_type VARCHAR(20) NOT NULL,
      adjustment_value DECIMAL(10, 2) NOT NULL,
      conditions JSONB NOT NULL DEFAULT '{}'::jsonb,
      priority INT NOT NULL DEFAULT 10,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_pricing_rules_active
      ON pricing_rules (property_id, is_active, priority)
  `;
  console.log('✓ Tabla pricing_rules e índice creados');

  // 4. Tabla de desglose congelado noche por noche en reservas
  await sql`
    CREATE TABLE IF NOT EXISTS booking_nights (
      id BIGSERIAL PRIMARY KEY,
      booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      calendar_date DATE NOT NULL,
      base_price DECIMAL(10, 2) NOT NULL,
      final_price DECIMAL(10, 2) NOT NULL,
      applied_rule_label VARCHAR(120),
      CONSTRAINT uq_booking_night UNIQUE (booking_id, calendar_date)
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_booking_nights_booking_id
      ON booking_nights (booking_id)
  `;
  console.log('✓ Tabla booking_nights e índice creados');

  // 5. Índice de fechas en bookings y constraint anti-solapamiento (si btree_gist está disponible)
  await sql`
    CREATE INDEX IF NOT EXISTS idx_bookings_property_dates
      ON bookings (property_id, start_date, end_date)
      WHERE status != 'cancelled'
  `;

  try {
    await sql`CREATE EXTENSION IF NOT EXISTS btree_gist`;
    await sql`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'no_overlapping_active_bookings'
        ) THEN
          ALTER TABLE bookings
          ADD CONSTRAINT no_overlapping_active_bookings
          EXCLUDE USING gist (
            property_id WITH =,
            daterange(start_date, end_date, '[)') WITH &&
          )
          WHERE (status != 'cancelled');
        END IF;
      END $$;
    `;
    console.log('✓ Constraint anti-solapamiento GiST aplicado en bookings');
  } catch (gistErr) {
    console.warn('⚠ No se pudo aplicar el constraint GiST (puede haber reservas solapadas existentes o extensión restringida):', gistErr.message);
  }

  console.log('Migración finalizada con éxito.');
}

migrate().catch((err) => {
  console.error('Error en migración:', err);
  process.exit(1);
});
