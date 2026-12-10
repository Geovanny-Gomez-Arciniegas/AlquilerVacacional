const { sql } = require('@vercel/postgres');

async function migrateLocation() {
  console.log('Agregando columnas de ubicación (latitude, longitude, address) a properties...');

  await sql`
    ALTER TABLE properties
      ADD COLUMN IF NOT EXISTS address VARCHAR(255),
      ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
      ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_properties_lat_lng
      ON properties (latitude, longitude)
      WHERE latitude IS NOT NULL AND longitude IS NOT NULL
  `;

  console.log('✓ Columnas e índice de geolocalización creados correctamente.');
}

migrateLocation().catch((err) => {
  console.error('Error en migración de ubicación:', err);
  process.exit(1);
});
