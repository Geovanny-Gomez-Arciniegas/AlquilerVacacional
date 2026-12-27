import { sql } from '@vercel/postgres';

let schemaReadyPromise: Promise<void> | null = null;

/**
 * Asegura de forma idempotente (una sola vez por proceso) que las tablas
 * y columnas de precios dinámicos existan en PostgreSQL.
 */
export async function ensureDynamicPricingSchema(): Promise<void> {
  if (schemaReadyPromise) {
    return schemaReadyPromise;
  }

  schemaReadyPromise = (async () => {
    try {
      await sql`
        ALTER TABLE properties
          ADD COLUMN IF NOT EXISTS weekend_price DECIMAL(10, 2),
          ADD COLUMN IF NOT EXISTS cleaning_fee DECIMAL(10, 2) NOT NULL DEFAULT 0,
          ADD COLUMN IF NOT EXISTS min_price_floor DECIMAL(10, 2),
          ADD COLUMN IF NOT EXISTS max_price_ceiling DECIMAL(10, 2),
          ADD COLUMN IF NOT EXISTS min_nights_default INT NOT NULL DEFAULT 1,
          ADD COLUMN IF NOT EXISTS timezone VARCHAR(50) NOT NULL DEFAULT 'America/Bogota',
          ADD COLUMN IF NOT EXISTS address VARCHAR(255),
          ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
          ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION,
          ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT TRUE,
          ADD COLUMN IF NOT EXISTS title_en VARCHAR(255),
          ADD COLUMN IF NOT EXISTS description_en TEXT,
          ADD COLUMN IF NOT EXISTS beds_config JSONB NOT NULL DEFAULT '{}'::jsonb
      `;

      await sql`
        ALTER TABLE images
          ADD COLUMN IF NOT EXISTS display_order INT NOT NULL DEFAULT 0
      `;

      // Unidades físicas de inventario (1 calendario maestro compartido entre múltiples presentaciones)
      await sql`
        CREATE TABLE IF NOT EXISTS inventory_units (
          id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
          host_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          name VARCHAR(160) NOT NULL,
          ical_token VARCHAR(64) NOT NULL UNIQUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;

      await sql`
        ALTER TABLE properties
          ADD COLUMN IF NOT EXISTS inventory_unit_id UUID REFERENCES inventory_units(id) ON DELETE SET NULL
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_properties_inventory_unit_id
          ON properties (inventory_unit_id)
      `;

      await sql`
        ALTER TABLE bookings
          ADD COLUMN IF NOT EXISTS inventory_unit_id UUID REFERENCES inventory_units(id) ON DELETE SET NULL,
          ADD COLUMN IF NOT EXISTS cleaning_fee DECIMAL(10, 2) NOT NULL DEFAULT 0,
          ADD COLUMN IF NOT EXISTS platform_fee_rate DECIMAL(5, 4) NOT NULL DEFAULT 0.10,
          ADD COLUMN IF NOT EXISTS platform_fee DECIMAL(10, 2) NOT NULL DEFAULT 0,
          ADD COLUMN IF NOT EXISTS host_payout DECIMAL(10, 2)
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_bookings_inventory_unit_id
          ON bookings (inventory_unit_id)
      `;

      // Constraint anti-doble-reserva a nivel de unidad física (compartida entre versiones)
      await sql`
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'no_overlapping_unit_bookings'
          ) THEN
            BEGIN
              CREATE EXTENSION IF NOT EXISTS btree_gist;
              ALTER TABLE bookings
                ADD CONSTRAINT no_overlapping_unit_bookings
                EXCLUDE USING gist (
                  inventory_unit_id WITH =,
                  daterange(start_date, end_date, '[)') WITH &&
                )
                WHERE (inventory_unit_id IS NOT NULL AND status <> 'cancelled');
            EXCEPTION WHEN OTHERS THEN
              RAISE NOTICE 'No se pudo crear no_overlapping_unit_bookings: %', SQLERRM;
            END;
          END IF;
        END
        $$;
      `;

      // Calendarios externos iCal (.ics) de Airbnb, Booking.com, Vrbo, Expedia, Google, etc.
      await sql`
        CREATE TABLE IF NOT EXISTS external_calendars (
          id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
          inventory_unit_id UUID NOT NULL REFERENCES inventory_units(id) ON DELETE CASCADE,
          platform VARCHAR(32) NOT NULL DEFAULT 'other',
          name VARCHAR(120) NOT NULL,
          ical_url TEXT NOT NULL,
          last_synced_at TIMESTAMP,
          last_sync_status VARCHAR(20) NOT NULL DEFAULT 'pending',
          last_sync_error TEXT,
          events_count INT NOT NULL DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_external_calendars_unit
          ON external_calendars (inventory_unit_id)
      `;

      // Eventos importados desde calendarios externos (separados de bloqueos manuales para auto-liberar cancelaciones)
      await sql`
        CREATE TABLE IF NOT EXISTS external_calendar_events (
          id BIGSERIAL PRIMARY KEY,
          external_calendar_id UUID NOT NULL REFERENCES external_calendars(id) ON DELETE CASCADE,
          inventory_unit_id UUID NOT NULL REFERENCES inventory_units(id) ON DELETE CASCADE,
          uid VARCHAR(255) NOT NULL,
          summary VARCHAR(255),
          start_date DATE NOT NULL,
          end_date DATE NOT NULL,
          synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_ext_events_unit_dates
          ON external_calendar_events (inventory_unit_id, start_date, end_date)
      `;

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
    } catch (error) {
      schemaReadyPromise = null;
      throw error;
    }
  })();

  return schemaReadyPromise;
}
