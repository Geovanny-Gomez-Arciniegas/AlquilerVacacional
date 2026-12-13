import { sql } from '@vercel/postgres';
import {
  User,
  Property,
  PropertyWithPrimaryImage,
  PropertyDetail,
  Image,
  FormattedBooking,
  ReviewWithGuest,
  PropertyFilters,
  CalendarDayOverride,
  PricingRule,
  BookedDateRange,
} from './definitions';
import { ensureDynamicPricingSchema } from './pricing-schema';
import { unstable_noStore as noStore } from 'next/cache';

const ITEMS_PER_PAGE = 6;

// ==========================================
// PROPERTIES
// ==========================================

export async function fetchFilteredProperties(
  queryOrFilters: string | PropertyFilters,
  currentPage: number = 1,
  categoryParam?: string
) {
  noStore();
  
  let query = '';
  let category = categoryParam || '';
  let minPrice = 0;
  let maxPrice = 999999999;
  let guests = 0;
  let bedrooms = 0;
  let bathrooms = 0;
  let amenities: string[] = [];
  let startDate = '';
  let endDate = '';

  if (typeof queryOrFilters === 'object' && queryOrFilters !== null) {
    query = queryOrFilters.query || '';
    category = queryOrFilters.category || category || '';
    minPrice = queryOrFilters.minPrice || 0;
    maxPrice = queryOrFilters.maxPrice || 999999999;
    guests = queryOrFilters.guests || 0;
    bedrooms = queryOrFilters.bedrooms || 0;
    bathrooms = queryOrFilters.bathrooms || 0;
    amenities = queryOrFilters.amenities || [];
    startDate = queryOrFilters.startDate || '';
    endDate = queryOrFilters.endDate || '';
  } else {
    query = queryOrFilters || '';
  }

  const offset = (currentPage - 1) * ITEMS_PER_PAGE;
  const hasDateFilter = Boolean(startDate && endDate);

  try {
    let data;
    if (hasDateFilter) {
      data = await sql<PropertyWithPrimaryImage>`
        SELECT 
          p.id, 
          p.title, 
          p.city, 
          p.country, 
          p.address,
          p.latitude,
          p.longitude,
          p.category,
          p.price_per_night, 
          p.max_guests,
          p.bedrooms,
          p.bathrooms,
          p.amenities,
          p.rating,
          u.name AS host_name,
          i.url AS image_url
        FROM properties p
        LEFT JOIN users u ON p.host_id = u.id
        LEFT JOIN images i ON p.id = i.property_id AND i.is_primary = true
        WHERE
          (${category ? category : ''} = '' OR p.category ILIKE ${`%${category}%`}) AND
          (p.title ILIKE ${`%${query}%`} OR p.city ILIKE ${`%${query}%`} OR p.country ILIKE ${`%${query}%`}) AND
          (p.price_per_night >= ${minPrice}) AND
          (p.price_per_night <= ${maxPrice}) AND
          (p.max_guests >= ${guests}) AND
          (p.bedrooms >= ${bedrooms}) AND
          (p.bathrooms >= ${bathrooms}) AND
          NOT EXISTS (
            SELECT 1 FROM bookings b
            WHERE b.property_id = p.id
              AND b.status != 'cancelled'
              AND b.start_date < ${endDate}::date
              AND b.end_date > ${startDate}::date
          ) AND
          NOT EXISTS (
            SELECT 1 FROM property_calendar_days c
            WHERE c.property_id = p.id
              AND c.status IN ('blocked', 'hold')
              AND c.calendar_date >= ${startDate}::date
              AND c.calendar_date < ${endDate}::date
          )
        ORDER BY p.created_at DESC
        LIMIT ${ITEMS_PER_PAGE} OFFSET ${offset}
      `;
    } else {
      data = await sql<PropertyWithPrimaryImage>`
        SELECT 
          p.id, 
          p.title, 
          p.city, 
          p.country, 
          p.address,
          p.latitude,
          p.longitude,
          p.category,
          p.price_per_night, 
          p.max_guests,
          p.bedrooms,
          p.bathrooms,
          p.amenities,
          p.rating,
          u.name AS host_name,
          i.url AS image_url
        FROM properties p
        LEFT JOIN users u ON p.host_id = u.id
        LEFT JOIN images i ON p.id = i.property_id AND i.is_primary = true
        WHERE
          (${category ? category : ''} = '' OR p.category ILIKE ${`%${category}%`}) AND
          (p.title ILIKE ${`%${query}%`} OR p.city ILIKE ${`%${query}%`} OR p.country ILIKE ${`%${query}%`}) AND
          (p.price_per_night >= ${minPrice}) AND
          (p.price_per_night <= ${maxPrice}) AND
          (p.max_guests >= ${guests}) AND
          (p.bedrooms >= ${bedrooms}) AND
          (p.bathrooms >= ${bathrooms})
        ORDER BY p.created_at DESC
        LIMIT ${ITEMS_PER_PAGE} OFFSET ${offset}
      `;
    }

    let rows = data.rows;

    // Filtrar por comodidades (amenities) si fueron seleccionadas
    if (amenities.length > 0) {
      rows = rows.filter((prop) => {
        if (!prop.amenities) return false;
        return amenities.every((a) => prop.amenities.includes(a));
      });
    }

    return rows;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch properties.');
  }
}

export async function fetchPropertiesPages(
  queryOrFilters: string | PropertyFilters,
  categoryParam?: string
) {
  noStore();

  let query = '';
  let category = categoryParam || '';
  let minPrice = 0;
  let maxPrice = 999999999;
  let guests = 0;
  let bedrooms = 0;
  let bathrooms = 0;
  let startDate = '';
  let endDate = '';

  if (typeof queryOrFilters === 'object' && queryOrFilters !== null) {
    query = queryOrFilters.query || '';
    category = queryOrFilters.category || category || '';
    minPrice = queryOrFilters.minPrice || 0;
    maxPrice = queryOrFilters.maxPrice || 999999999;
    guests = queryOrFilters.guests || 0;
    bedrooms = queryOrFilters.bedrooms || 0;
    bathrooms = queryOrFilters.bathrooms || 0;
    startDate = queryOrFilters.startDate || '';
    endDate = queryOrFilters.endDate || '';
  } else {
    query = queryOrFilters || '';
  }

  const hasDateFilter = Boolean(startDate && endDate);

  try {
    let count;
    if (hasDateFilter) {
      count = await sql`
        SELECT COUNT(*)
        FROM properties p
        WHERE
          (${category ? category : ''} = '' OR p.category ILIKE ${`%${category}%`}) AND
          (p.title ILIKE ${`%${query}%`} OR p.city ILIKE ${`%${query}%`} OR p.country ILIKE ${`%${query}%`}) AND
          (p.price_per_night >= ${minPrice}) AND
          (p.price_per_night <= ${maxPrice}) AND
          (p.max_guests >= ${guests}) AND
          (p.bedrooms >= ${bedrooms}) AND
          (p.bathrooms >= ${bathrooms}) AND
          NOT EXISTS (
            SELECT 1 FROM bookings b
            WHERE b.property_id = p.id
              AND b.status != 'cancelled'
              AND b.start_date < ${endDate}::date
              AND b.end_date > ${startDate}::date
          ) AND
          NOT EXISTS (
            SELECT 1 FROM property_calendar_days c
            WHERE c.property_id = p.id
              AND c.status IN ('blocked', 'hold')
              AND c.calendar_date >= ${startDate}::date
              AND c.calendar_date < ${endDate}::date
          )
      `;
    } else {
      count = await sql`
        SELECT COUNT(*)
        FROM properties p
        WHERE
          (${category ? category : ''} = '' OR p.category ILIKE ${`%${category}%`}) AND
          (p.title ILIKE ${`%${query}%`} OR p.city ILIKE ${`%${query}%`} OR p.country ILIKE ${`%${query}%`}) AND
          (p.price_per_night >= ${minPrice}) AND
          (p.price_per_night <= ${maxPrice}) AND
          (p.max_guests >= ${guests}) AND
          (p.bedrooms >= ${bedrooms}) AND
          (p.bathrooms >= ${bathrooms})
      `;
    }

    const totalPages = Math.ceil(Number(count.rows[0].count) / ITEMS_PER_PAGE);
    return totalPages;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch total number of properties.');
  }
}



const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fetchPropertyById(id: string) {
  noStore();
  if (!id || !UUID_REGEX.test(id)) {
    return null;
  }
  try {
    await ensureDynamicPricingSchema();

    const propertyData = await sql`
      SELECT 
        p.*,
        u.name AS host_name,
        u.email AS host_email
      FROM properties p
      LEFT JOIN users u ON p.host_id = u.id
      WHERE p.id = ${id}
    `;

    if (propertyData.rows.length === 0) {
      return null;
    }

    const imagesData = await sql`
      SELECT *
      FROM images
      WHERE property_id = ${id}
      ORDER BY is_primary DESC, display_order ASC, created_at ASC
    `;

    const property = propertyData.rows[0];
    
    return {
      ...property,
      images: imagesData.rows
    } as PropertyDetail;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch property details.');
  }
}

// ==========================================
// HOST DASHBOARD
// ==========================================

export async function fetchHostProperties(hostId: string) {
  noStore();
  try {
    const data = await sql<PropertyWithPrimaryImage>`
      SELECT 
        p.id, 
        p.title, 
        p.city, 
        p.country, 
        p.address,
        p.latitude,
        p.longitude,
        p.category,
        p.price_per_night,
        p.weekend_price,
        p.min_price_floor,
        p.max_price_ceiling,
        p.min_nights_default,
        p.max_guests,
        p.bedrooms,
        p.bathrooms,
        p.amenities,
        p.rating,
        p.description,
        i.url AS image_url
      FROM properties p
      LEFT JOIN images i ON p.id = i.property_id AND i.is_primary = true
      WHERE p.host_id = ${hostId}
      ORDER BY p.created_at DESC
    `;
    return data.rows;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch host properties.');
  }
}

export async function fetchAllPropertiesForAdmin() {
  noStore();
  try {
    const data = await sql<PropertyWithPrimaryImage>`
      SELECT 
        p.id, 
        p.title, 
        p.city, 
        p.country, 
        p.address,
        p.latitude,
        p.longitude,
        p.category,
        p.price_per_night, 
        p.max_guests,
        p.bedrooms,
        p.bathrooms,
        p.amenities,
        p.rating,
        p.description,
        p.host_id,
        u.name AS host_name,
        i.url AS image_url
      FROM properties p
      LEFT JOIN users u ON p.host_id = u.id
      LEFT JOIN images i ON p.id = i.property_id AND i.is_primary = true
      ORDER BY p.created_at DESC
    `;
    return data.rows;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch all properties for admin.');
  }
}

export async function fetchHostStats(hostId: string) {
  noStore();
  try {
    // 1. Ganancias totales (reservas confirmadas o pendientes, omitimos cancelled)
    const earningsData = await sql`
      SELECT SUM(b.total_price) as total
      FROM bookings b
      JOIN properties p ON b.property_id = p.id
      WHERE p.host_id = ${hostId} AND b.status != 'cancelled'
    `;
    const totalEarnings = Number(earningsData.rows[0].total) || 0;

    // 2. Promedio de calificación y número de propiedades
    const ratingData = await sql`
      SELECT AVG(rating) as avg_rating, COUNT(id) as total_props
      FROM properties
      WHERE host_id = ${hostId}
    `;
    const averageRating = Number(ratingData.rows[0].avg_rating) || 0;
    const totalProps = Number(ratingData.rows[0].total_props) || 0;

    // 3. Reservas totales
    const bookingsCountData = await sql`
      SELECT COUNT(b.id) as count
      FROM bookings b
      JOIN properties p ON b.property_id = p.id
      WHERE p.host_id = ${hostId}
    `;
    const totalBookings = Number(bookingsCountData.rows[0].count) || 0;

    // 4. Lista de reservas
    const bookingsData = await sql`
      SELECT 
        b.id,
        p.title AS property_title,
        u.name AS guest_name,
        b.start_date,
        b.end_date,
        b.total_price,
        b.status
      FROM bookings b
      JOIN properties p ON b.property_id = p.id
      JOIN users u ON b.guest_id = u.id
      WHERE p.host_id = ${hostId}
      ORDER BY b.created_at DESC
    `;

    return {
      totalEarnings,
      occupancyRate: totalProps > 0 ? 65 : 0, // Mock for now or calculate based on dates
      averageRating,
      totalBookings,
      bookingsList: bookingsData.rows,
    };
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch host stats.');
  }
}

// ==========================================
// BOOKINGS
// ==========================================

export async function fetchLatestBookings() {
  noStore();
  try {
    const data = await sql<FormattedBooking>`
      SELECT 
        b.id, 
        b.start_date, 
        b.end_date, 
        b.total_price, 
        b.status,
        p.title AS property_title,
        p.city AS property_city,
        u.name AS guest_name,
        u.email AS guest_email
      FROM bookings b
      JOIN properties p ON b.property_id = p.id
      JOIN users u ON b.guest_id = u.id
      ORDER BY b.created_at DESC
      LIMIT 5
    `;

    return data.rows;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch the latest bookings.');
  }
}

// ==========================================
// USERS
// ==========================================

export async function getUser(email: string) {
  try {
    const user = await sql<User>`SELECT * FROM users WHERE email=${email}`;
    return user.rows[0];
  } catch (error) {
    console.error('Failed to fetch user:', error);
    throw new Error('Failed to fetch user.');
  }
}

// ==========================================
// REVIEWS
// ==========================================

export async function fetchPropertyReviews(propertyId: string) {
  noStore();
  if (!propertyId || !UUID_REGEX.test(propertyId)) {
    return [];
  }
  try {
    const data = await sql<ReviewWithGuest>`
      SELECT 
        r.id,
        r.property_id,
        r.guest_id,
        r.rating,
        r.comment,
        r.created_at,
        u.name AS guest_name
      FROM reviews r
      JOIN users u ON r.guest_id = u.id
      WHERE r.property_id = ${propertyId}
      ORDER BY r.created_at DESC
    `;
    return data.rows;
  } catch (error) {
    console.error('Database Error:', error);
    return [];
  }
}

// ==========================================
// GUEST BOOKINGS
// ==========================================

export async function fetchGuestBookings(guestId: string) {
  noStore();
  if (!guestId || !UUID_REGEX.test(guestId)) {
    return [];
  }
  try {
    const data = await sql<FormattedBooking>`
      SELECT 
        b.id,
        b.property_id,
        b.guest_id,
        b.start_date, 
        b.end_date, 
        b.total_price, 
        b.status,
        b.created_at,
        p.title AS property_title,
        p.city AS property_city,
        u.name AS guest_name,
        u.email AS guest_email,
        (
          SELECT i.url
          FROM images i
          WHERE i.property_id = p.id
          ORDER BY i.is_primary DESC, i.created_at ASC
          LIMIT 1
        ) AS property_image
      FROM bookings b
      JOIN properties p ON b.property_id = p.id
      JOIN users u ON b.guest_id = u.id
      WHERE b.guest_id = ${guestId}
      ORDER BY b.created_at DESC
    `;
    return data.rows;
  } catch (error) {
    console.error('Database Error in fetchGuestBookings:', error);
    throw new Error('Failed to fetch guest bookings.');
  }
}

// ==========================================
// DYNAMIC PRICING & CALENDAR
// ==========================================

function formatSqlDateOnly(value: unknown): string {
  if (!value) return '';
  if (value instanceof Date) {
    const y = value.getUTCFullYear();
    const m = String(value.getUTCMonth() + 1).padStart(2, '0');
    const d = String(value.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(value).split('T')[0];
}

export interface PropertyPricingBundle {
  propertyId: string;
  basePrice: number;
  weekendPrice: number | null;
  minPriceFloor: number | null;
  maxPriceCeiling: number | null;
  minNightsDefault: number;
  timezone: string;
  overrides: CalendarDayOverride[];
  rules: PricingRule[];
  bookedRanges: BookedDateRange[];
}

export async function fetchPropertyPricingBundle(
  propertyId: string
): Promise<PropertyPricingBundle | null> {
  noStore();
  if (!propertyId || !UUID_REGEX.test(propertyId)) {
    return null;
  }

  try {
    await ensureDynamicPricingSchema();

    const [propRes, overridesRes, rulesRes, bookingsRes] = await Promise.all([
      sql`
        SELECT
          id,
          price_per_night,
          weekend_price,
          min_price_floor,
          max_price_ceiling,
          min_nights_default,
          timezone
        FROM properties
        WHERE id = ${propertyId}
        LIMIT 1
      `,
      sql`
        SELECT
          id,
          property_id,
          calendar_date,
          status,
          custom_price,
          min_stay,
          note
        FROM property_calendar_days
        WHERE property_id = ${propertyId}
          AND calendar_date >= CURRENT_DATE - INTERVAL '1 day'
        ORDER BY calendar_date ASC
      `,
      sql`
        SELECT
          id,
          property_id,
          rule_type,
          name,
          start_date,
          end_date,
          adjustment_type,
          adjustment_value,
          conditions,
          priority,
          is_active
        FROM pricing_rules
        WHERE property_id = ${propertyId}
        ORDER BY priority DESC, created_at DESC
      `,
      sql`
        SELECT start_date, end_date
        FROM bookings
        WHERE property_id = ${propertyId}
          AND status != 'cancelled'
          AND end_date >= CURRENT_DATE
        ORDER BY start_date ASC
      `,
    ]);

    if (propRes.rows.length === 0) {
      return null;
    }

    const prop = propRes.rows[0];

    const overrides: CalendarDayOverride[] = overridesRes.rows.map((row) => ({
      id: String(row.id),
      property_id: String(row.property_id),
      calendar_date: formatSqlDateOnly(row.calendar_date),
      status: (row.status || 'available') as CalendarDayOverride['status'],
      custom_price: row.custom_price !== null ? Number(row.custom_price) : null,
      min_stay: row.min_stay !== null ? Number(row.min_stay) : null,
      note: row.note ? String(row.note) : null,
    }));

    const rules: PricingRule[] = rulesRes.rows.map((row) => ({
      id: String(row.id),
      property_id: String(row.property_id),
      rule_type: row.rule_type as PricingRule['rule_type'],
      name: String(row.name),
      start_date: row.start_date ? formatSqlDateOnly(row.start_date) : null,
      end_date: row.end_date ? formatSqlDateOnly(row.end_date) : null,
      adjustment_type: row.adjustment_type as PricingRule['adjustment_type'],
      adjustment_value: Number(row.adjustment_value),
      conditions: (row.conditions && typeof row.conditions === 'object' ? row.conditions : {}) as PricingRule['conditions'],
      priority: Number(row.priority) || 10,
      is_active: Boolean(row.is_active),
    }));

    const bookedRanges: BookedDateRange[] = bookingsRes.rows.map((row) => ({
      start_date: formatSqlDateOnly(row.start_date),
      end_date: formatSqlDateOnly(row.end_date),
    }));

    return {
      propertyId: String(prop.id),
      basePrice: Number(prop.price_per_night) || 0,
      weekendPrice: prop.weekend_price !== null && prop.weekend_price !== undefined ? Number(prop.weekend_price) : null,
      minPriceFloor: prop.min_price_floor !== null && prop.min_price_floor !== undefined ? Number(prop.min_price_floor) : null,
      maxPriceCeiling: prop.max_price_ceiling !== null && prop.max_price_ceiling !== undefined ? Number(prop.max_price_ceiling) : null,
      minNightsDefault: Number(prop.min_nights_default) || 1,
      timezone: String(prop.timezone || 'America/Bogota'),
      overrides,
      rules,
      bookedRanges,
    };
  } catch (error) {
    console.error('Database Error in fetchPropertyPricingBundle:', error);
    return null;
  }
}

