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
  ExternalCalendar,
  ExternalCalendarPlatform,
  SiblingPropertySummary,
} from './definitions';
import { ensureDynamicPricingSchema } from './pricing-schema';
import { ensureUserProfileSchema } from './user-profile';
import { DEFAULT_PROMO_HOST_PHONE, isFounderPromoHostName } from './phone';
import { normalizeAmenityId } from './amenities';
import { unstable_noStore as noStore } from 'next/cache';

export const ITEMS_PER_PAGE = 12;

function matchesNormalizedAmenities(
  propAmenities: string[] | null | undefined,
  requestedAmenities: string[]
): boolean {
  if (requestedAmenities.length === 0) return true;
  if (!propAmenities || propAmenities.length === 0) return false;
  const normalizedRequested = requestedAmenities
    .map((a) => normalizeAmenityId(a))
    .filter(Boolean);
  if (normalizedRequested.length === 0) return true;
  const propAmenitySet = new Set(propAmenities.map((a) => normalizeAmenityId(a)));
  return normalizedRequested.every((a) => propAmenitySet.has(a));
}

function isTransientDbError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as any;
  const msg = `${err.message || ''} ${err.sourceError?.message || ''} ${err.sourceError?.cause?.message || ''}`.toLowerCase();
  const code = String(err.code || err.sourceError?.cause?.code || '');
  return (
    code === 'UND_ERR_CONNECT_TIMEOUT' ||
    code === 'ECONNRESET' ||
    code === 'ETIMEDOUT' ||
    code === 'EAI_AGAIN' ||
    msg.includes('fetch failed') ||
    msg.includes('connect timeout') ||
    msg.includes('connection terminated')
  );
}

async function withDbRetry<T>(operation: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < maxRetries && isTransientDbError(error)) {
        await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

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

  const safePage = Math.max(1, Math.floor(Number(currentPage) || 1));
  const offset = (safePage - 1) * ITEMS_PER_PAGE;
  const hasDateFilter = Boolean(startDate && endDate);
  const hasAmenitiesFilter = amenities.length > 0;
  const sqlLimit = hasAmenitiesFilter ? 1000 : ITEMS_PER_PAGE;
  const sqlOffset = hasAmenitiesFilter ? 0 : offset;

  try {
    const data = await withDbRetry(async () => {
      await ensureDynamicPricingSchema();
      if (hasDateFilter) {
        return sql<PropertyWithPrimaryImage>`
          SELECT 
            p.id, 
            p.title, 
            p.title_en,
            p.city, 
            p.country, 
            p.address,
            p.latitude,
            p.longitude,
            p.category,
            p.price_per_night, 
            COALESCE(p.cleaning_fee, 0) AS cleaning_fee,
            p.max_guests,
            p.bedrooms,
            p.bathrooms,
            p.amenities,
            p.beds_config,
            p.rating,
            u.name AS host_name,
            i.url AS image_url
          FROM properties p
          LEFT JOIN users u ON p.host_id = u.id
          LEFT JOIN images i ON p.id = i.property_id AND i.is_primary = true
          WHERE
            COALESCE(p.is_published, true) = true AND
            (${category ? category : ''} = '' OR p.category ILIKE ${`%${category}%`}) AND
            (p.title ILIKE ${`%${query}%`} OR COALESCE(p.title_en, '') ILIKE ${`%${query}%`} OR p.city ILIKE ${`%${query}%`} OR p.country ILIKE ${`%${query}%`}) AND
            (p.price_per_night >= ${minPrice}) AND
            (p.price_per_night <= ${maxPrice}) AND
            (p.max_guests >= ${guests}) AND
            (p.bedrooms >= ${bedrooms}) AND
            (p.bathrooms >= ${bathrooms}) AND
            NOT EXISTS (
              SELECT 1 FROM bookings b
              LEFT JOIN properties bp ON bp.id = b.property_id
              WHERE b.status != 'cancelled'
                AND b.start_date < ${endDate}::date
                AND b.end_date > ${startDate}::date
                AND (
                  b.property_id = p.id
                  OR (
                    p.inventory_unit_id IS NOT NULL
                    AND (b.inventory_unit_id = p.inventory_unit_id OR bp.inventory_unit_id = p.inventory_unit_id)
                  )
                )
            ) AND
            NOT EXISTS (
              SELECT 1 FROM property_calendar_days c
              LEFT JOIN properties cp ON cp.id = c.property_id
              WHERE c.status IN ('blocked', 'hold')
                AND c.calendar_date >= ${startDate}::date
                AND c.calendar_date < ${endDate}::date
                AND (
                  c.property_id = p.id
                  OR (p.inventory_unit_id IS NOT NULL AND cp.inventory_unit_id = p.inventory_unit_id)
                )
            ) AND
            NOT EXISTS (
              SELECT 1 FROM external_calendar_events e
              WHERE p.inventory_unit_id IS NOT NULL
                AND e.inventory_unit_id = p.inventory_unit_id
                AND e.start_date < ${endDate}::date
                AND e.end_date > ${startDate}::date
            )
          ORDER BY p.created_at DESC
          LIMIT ${sqlLimit} OFFSET ${sqlOffset}
        `;
      }

      return sql<PropertyWithPrimaryImage>`
        SELECT 
          p.id, 
          p.title, 
          p.title_en,
          p.city, 
          p.country, 
          p.address,
          p.latitude,
          p.longitude,
          p.category,
          p.price_per_night, 
          COALESCE(p.cleaning_fee, 0) AS cleaning_fee,
          p.max_guests,
          p.bedrooms,
          p.bathrooms,
          p.amenities,
          p.beds_config,
          p.rating,
          u.name AS host_name,
          i.url AS image_url
        FROM properties p
        LEFT JOIN users u ON p.host_id = u.id
        LEFT JOIN images i ON p.id = i.property_id AND i.is_primary = true
        WHERE
          COALESCE(p.is_published, true) = true AND
          (${category ? category : ''} = '' OR p.category ILIKE ${`%${category}%`}) AND
          (p.title ILIKE ${`%${query}%`} OR COALESCE(p.title_en, '') ILIKE ${`%${query}%`} OR p.city ILIKE ${`%${query}%`} OR p.country ILIKE ${`%${query}%`}) AND
          (p.price_per_night >= ${minPrice}) AND
          (p.price_per_night <= ${maxPrice}) AND
          (p.max_guests >= ${guests}) AND
          (p.bedrooms >= ${bedrooms}) AND
          (p.bathrooms >= ${bathrooms})
        ORDER BY p.created_at DESC
        LIMIT ${sqlLimit} OFFSET ${sqlOffset}
      `;
    });

    let rows = data.rows;

    // Filtrar por comodidades (amenities) normalizando IDs y nombres heredados
    if (hasAmenitiesFilter) {
      rows = rows.filter((prop) => matchesNormalizedAmenities(prop.amenities, amenities));
      rows = rows.slice(offset, offset + ITEMS_PER_PAGE);
    }

    return rows;
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch properties.');
  }
}

export async function fetchPropertiesPagination(
  queryOrFilters: string | PropertyFilters,
  categoryParam?: string
): Promise<{ totalCount: number; totalPages: number }> {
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

  const hasDateFilter = Boolean(startDate && endDate);
  const hasAmenitiesFilter = amenities.length > 0;

  try {
    await withDbRetry(() => ensureDynamicPricingSchema());

    let totalCount = 0;

    if (hasAmenitiesFilter) {
      const result = hasDateFilter
        ? await sql<{ amenities: string[] | null }>`
            SELECT p.amenities
            FROM properties p
            WHERE
              COALESCE(p.is_published, true) = true AND
              (${category ? category : ''} = '' OR p.category ILIKE ${`%${category}%`}) AND
              (p.title ILIKE ${`%${query}%`} OR COALESCE(p.title_en, '') ILIKE ${`%${query}%`} OR p.city ILIKE ${`%${query}%`} OR p.country ILIKE ${`%${query}%`}) AND
              (p.price_per_night >= ${minPrice}) AND
              (p.price_per_night <= ${maxPrice}) AND
              (p.max_guests >= ${guests}) AND
              (p.bedrooms >= ${bedrooms}) AND
              (p.bathrooms >= ${bathrooms}) AND
              NOT EXISTS (
                SELECT 1 FROM bookings b
                LEFT JOIN properties bp ON bp.id = b.property_id
                WHERE b.status != 'cancelled'
                  AND b.start_date < ${endDate}::date
                  AND b.end_date > ${startDate}::date
                  AND (
                    b.property_id = p.id
                    OR (
                      p.inventory_unit_id IS NOT NULL
                      AND (b.inventory_unit_id = p.inventory_unit_id OR bp.inventory_unit_id = p.inventory_unit_id)
                    )
                  )
              ) AND
              NOT EXISTS (
                SELECT 1 FROM property_calendar_days c
                LEFT JOIN properties cp ON cp.id = c.property_id
                WHERE c.status IN ('blocked', 'hold')
                  AND c.calendar_date >= ${startDate}::date
                  AND c.calendar_date < ${endDate}::date
                  AND (
                    c.property_id = p.id
                    OR (p.inventory_unit_id IS NOT NULL AND cp.inventory_unit_id = p.inventory_unit_id)
                  )
              ) AND
              NOT EXISTS (
                SELECT 1 FROM external_calendar_events e
                WHERE p.inventory_unit_id IS NOT NULL
                  AND e.inventory_unit_id = p.inventory_unit_id
                  AND e.start_date < ${endDate}::date
                  AND e.end_date > ${startDate}::date
              )
          `
        : await sql<{ amenities: string[] | null }>`
            SELECT p.amenities
            FROM properties p
            WHERE
              COALESCE(p.is_published, true) = true AND
              (${category ? category : ''} = '' OR p.category ILIKE ${`%${category}%`}) AND
              (p.title ILIKE ${`%${query}%`} OR COALESCE(p.title_en, '') ILIKE ${`%${query}%`} OR p.city ILIKE ${`%${query}%`} OR p.country ILIKE ${`%${query}%`}) AND
              (p.price_per_night >= ${minPrice}) AND
              (p.price_per_night <= ${maxPrice}) AND
              (p.max_guests >= ${guests}) AND
              (p.bedrooms >= ${bedrooms}) AND
              (p.bathrooms >= ${bathrooms})
          `;

      totalCount = result.rows.filter((row) =>
        matchesNormalizedAmenities(row.amenities, amenities)
      ).length;
    } else {
      const count = hasDateFilter
        ? await sql`
            SELECT COUNT(*)
            FROM properties p
            WHERE
              COALESCE(p.is_published, true) = true AND
              (${category ? category : ''} = '' OR p.category ILIKE ${`%${category}%`}) AND
              (p.title ILIKE ${`%${query}%`} OR COALESCE(p.title_en, '') ILIKE ${`%${query}%`} OR p.city ILIKE ${`%${query}%`} OR p.country ILIKE ${`%${query}%`}) AND
              (p.price_per_night >= ${minPrice}) AND
              (p.price_per_night <= ${maxPrice}) AND
              (p.max_guests >= ${guests}) AND
              (p.bedrooms >= ${bedrooms}) AND
              (p.bathrooms >= ${bathrooms}) AND
              NOT EXISTS (
                SELECT 1 FROM bookings b
                LEFT JOIN properties bp ON bp.id = b.property_id
                WHERE b.status != 'cancelled'
                  AND b.start_date < ${endDate}::date
                  AND b.end_date > ${startDate}::date
                  AND (
                    b.property_id = p.id
                    OR (
                      p.inventory_unit_id IS NOT NULL
                      AND (b.inventory_unit_id = p.inventory_unit_id OR bp.inventory_unit_id = p.inventory_unit_id)
                    )
                  )
              ) AND
              NOT EXISTS (
                SELECT 1 FROM property_calendar_days c
                LEFT JOIN properties cp ON cp.id = c.property_id
                WHERE c.status IN ('blocked', 'hold')
                  AND c.calendar_date >= ${startDate}::date
                  AND c.calendar_date < ${endDate}::date
                  AND (
                    c.property_id = p.id
                    OR (p.inventory_unit_id IS NOT NULL AND cp.inventory_unit_id = p.inventory_unit_id)
                  )
              ) AND
              NOT EXISTS (
                SELECT 1 FROM external_calendar_events e
                WHERE p.inventory_unit_id IS NOT NULL
                  AND e.inventory_unit_id = p.inventory_unit_id
                  AND e.start_date < ${endDate}::date
                  AND e.end_date > ${startDate}::date
              )
          `
        : await sql`
            SELECT COUNT(*)
            FROM properties p
            WHERE
              COALESCE(p.is_published, true) = true AND
              (${category ? category : ''} = '' OR p.category ILIKE ${`%${category}%`}) AND
              (p.title ILIKE ${`%${query}%`} OR COALESCE(p.title_en, '') ILIKE ${`%${query}%`} OR p.city ILIKE ${`%${query}%`} OR p.country ILIKE ${`%${query}%`}) AND
              (p.price_per_night >= ${minPrice}) AND
              (p.price_per_night <= ${maxPrice}) AND
              (p.max_guests >= ${guests}) AND
              (p.bedrooms >= ${bedrooms}) AND
              (p.bathrooms >= ${bathrooms})
          `;

      totalCount = Number(count.rows[0]?.count || 0);
    }

    const totalPages = Math.max(1, Math.ceil(totalCount / ITEMS_PER_PAGE));
    return { totalCount, totalPages };
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to fetch total number of properties.');
  }
}

export async function fetchPropertiesPages(
  queryOrFilters: string | PropertyFilters,
  categoryParam?: string
) {
  const { totalPages } = await fetchPropertiesPagination(queryOrFilters, categoryParam);
  return totalPages;
}

export type ReviewEligibilityReason =
  | 'eligible'
  | 'not_logged_in'
  | 'no_completed_stay'
  | 'stay_not_finished'
  | 'already_reviewed';

export type ReviewEligibility = {
  canReview: boolean;
  reason: ReviewEligibilityReason;
};

export async function fetchUserReviewEligibility(
  propertyId: string,
  userId?: string | null
): Promise<ReviewEligibility> {
  noStore();
  if (!userId || !UUID_REGEX.test(propertyId)) {
    return { canReview: false, reason: 'not_logged_in' };
  }

  try {
    const [bookingsRes, reviewsRes] = await Promise.all([
      sql<{ completed_count: string; upcoming_count: string }>`
        SELECT
          COUNT(*) FILTER (WHERE end_date <= CURRENT_DATE)::text AS completed_count,
          COUNT(*) FILTER (WHERE end_date > CURRENT_DATE)::text AS upcoming_count
        FROM bookings
        WHERE property_id = ${propertyId}
          AND guest_id = ${userId}
          AND status = 'confirmed'
      `,
      sql<{ reviews_count: string }>`
        SELECT COUNT(*)::text AS reviews_count
        FROM reviews
        WHERE property_id = ${propertyId}
          AND guest_id = ${userId}
      `,
    ]);

    const completedCount = Number(bookingsRes.rows[0]?.completed_count || 0);
    const upcomingCount = Number(bookingsRes.rows[0]?.upcoming_count || 0);
    const reviewsCount = Number(reviewsRes.rows[0]?.reviews_count || 0);

    if (completedCount === 0) {
      return {
        canReview: false,
        reason: upcomingCount > 0 ? 'stay_not_finished' : 'no_completed_stay',
      };
    }

    if (reviewsCount >= completedCount) {
      return { canReview: false, reason: 'already_reviewed' };
    }

    return { canReview: true, reason: 'eligible' };
  } catch (error) {
    console.error('Database Error:', error);
    return { canReview: false, reason: 'no_completed_stay' };
  }
}



const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fetchPropertyById(id: string) {
  noStore();
  if (!id || !UUID_REGEX.test(id)) {
    return null;
  }
  try {
    await Promise.all([
      ensureDynamicPricingSchema(),
      ensureUserProfileSchema(),
    ]);

    const propertyData = await sql`
      SELECT 
        p.*,
        COALESCE(NULLIF(TRIM(u.display_name), ''), u.name) AS host_name,
        u.name AS host_raw_name,
        u.email AS host_email,
        u.bio AS host_bio,
        u.phone AS host_phone_raw,
        u.allow_public_whatsapp AS host_allow_public_whatsapp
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

    const row = propertyData.rows[0];
    const isPromoHost =
      Boolean(row.host_allow_public_whatsapp) ||
      (isFounderPromoHostName(row.host_raw_name) &&
        row.host_allow_public_whatsapp !== false);

    const publicWhatsapp = isPromoHost
      ? String(row.host_phone_raw || '').trim() ||
        (isFounderPromoHostName(row.host_raw_name)
          ? DEFAULT_PROMO_HOST_PHONE
          : null)
      : null;

    const {
      host_raw_name: _rawName,
      host_phone_raw: _rawPhone,
      host_allow_public_whatsapp: _allowPromo,
      ...safeProperty
    } = row;
    void _rawName;
    void _rawPhone;
    void _allowPromo;

    return {
      ...safeProperty,
      host_public_whatsapp: publicWhatsapp,
      images: imagesData.rows,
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
    await ensureDynamicPricingSchema();
    const data = await sql<PropertyWithPrimaryImage>`
      SELECT 
        p.id, 
        p.title, 
        p.title_en,
        p.city, 
        p.country, 
        p.address,
        p.latitude,
        p.longitude,
        p.category,
        p.price_per_night,
        p.weekend_price,
        COALESCE(p.cleaning_fee, 0) AS cleaning_fee,
        p.min_price_floor,
        p.max_price_ceiling,
        p.min_nights_default,
        p.inventory_unit_id,
        iu.name AS inventory_unit_name,
        COALESCE(
          (SELECT COUNT(*)::int FROM properties sp WHERE sp.inventory_unit_id = p.inventory_unit_id),
          1
        ) AS shared_versions_count,
        p.max_guests,
        p.bedrooms,
        p.bathrooms,
        p.amenities,
        p.beds_config,
        p.rating,
        COALESCE(p.is_published, true) AS is_published,
        p.description,
        p.description_en,
        i.url AS image_url
      FROM properties p
      LEFT JOIN inventory_units iu ON p.inventory_unit_id = iu.id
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
    await ensureDynamicPricingSchema();
    const data = await sql<PropertyWithPrimaryImage>`
      SELECT 
        p.id, 
        p.title, 
        p.title_en,
        p.city, 
        p.country, 
        p.address,
        p.latitude,
        p.longitude,
        p.category,
        p.price_per_night, 
        COALESCE(p.cleaning_fee, 0) AS cleaning_fee,
        p.max_guests,
        p.bedrooms,
        p.bathrooms,
        p.amenities,
        p.beds_config,
        p.rating,
        COALESCE(p.is_published, true) AS is_published,
        p.description,
        p.description_en,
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
    await Promise.all([
      ensureDynamicPricingSchema(),
      ensureUserProfileSchema(),
    ]);
    // 1. Ganancias brutas, comisión EcoBooking (10%) e ingresos netos del anfitrión (90%)
    const earningsData = await sql`
      SELECT
        COALESCE(SUM(b.total_price), 0) AS total_gross,
        COALESCE(SUM(COALESCE(NULLIF(b.platform_fee, 0), ROUND(b.total_price * 0.10))), 0) AS total_platform_fee,
        COALESCE(SUM(COALESCE(b.host_payout, b.total_price - COALESCE(NULLIF(b.platform_fee, 0), ROUND(b.total_price * 0.10)))), 0) AS total_net
      FROM bookings b
      JOIN properties p ON b.property_id = p.id
      WHERE p.host_id = ${hostId} AND b.status != 'cancelled'
    `;
    const totalGrossEarnings = Number(earningsData.rows[0].total_gross) || 0;
    const totalPlatformFees = Number(earningsData.rows[0].total_platform_fee) || 0;
    const totalEarnings = Number(earningsData.rows[0].total_net) || 0;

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

    // 4. Lista de reservas con desglose de comisión (10%) y pago neto al anfitrión
    // Privacidad: el teléfono del huésped solo se comparte cuando la reserva está confirmada
    const bookingsData = await sql`
      SELECT 
        b.id,
        b.property_id,
        b.guest_id,
        p.title AS property_title,
        u.name AS guest_name,
        CASE WHEN b.status = 'confirmed' THEN u.phone ELSE NULL END AS guest_phone,
        b.start_date,
        b.end_date,
        b.total_price,
        COALESCE(b.cleaning_fee, 0) AS cleaning_fee,
        COALESCE(NULLIF(b.platform_fee, 0), ROUND(b.total_price * 0.10)) AS platform_fee,
        COALESCE(b.host_payout, b.total_price - COALESCE(NULLIF(b.platform_fee, 0), ROUND(b.total_price * 0.10))) AS host_payout,
        b.status
      FROM bookings b
      JOIN properties p ON b.property_id = p.id
      JOIN users u ON b.guest_id = u.id
      WHERE p.host_id = ${hostId}
      ORDER BY b.created_at DESC
    `;

    return {
      totalGrossEarnings,
      totalPlatformFees,
      totalEarnings,
      occupancyRate: totalProps > 0 ? 65 : 0,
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
    await ensureUserProfileSchema();
    const user = await sql<User>`SELECT * FROM users WHERE email=${email}`;
    return user.rows[0];
  } catch (error) {
    console.error('Failed to fetch user:', error);
    throw new Error('Failed to fetch user.');
  }
}

export async function fetchUserProfile(
  userId?: string | null,
  fallbackEmail?: string | null
): Promise<Omit<User, 'password'> | null> {
  noStore();
  try {
    await ensureUserProfileSchema();
    if (userId && UUID_REGEX.test(userId)) {
      const res = await sql<Omit<User, 'password'>>`
        SELECT
          id,
          name,
          email,
          role,
          phone,
          phone_country,
          display_name,
          bio,
          COALESCE(allow_public_whatsapp, false) AS allow_public_whatsapp,
          created_at,
          updated_at
        FROM users
        WHERE id = ${userId}
        LIMIT 1
      `;
      if (res.rows[0]) return res.rows[0];
    }

    if (fallbackEmail && fallbackEmail.trim()) {
      const normalized = fallbackEmail.trim().toLowerCase();
      const res = await sql<Omit<User, 'password'>>`
        SELECT
          id,
          name,
          email,
          role,
          phone,
          phone_country,
          display_name,
          bio,
          COALESCE(allow_public_whatsapp, false) AS allow_public_whatsapp,
          created_at,
          updated_at
        FROM users
        WHERE LOWER(email) = ${normalized}
        LIMIT 1
      `;
      if (res.rows[0]) return res.rows[0];
    }

    return null;
  } catch (error) {
    console.error('Failed to fetch user profile:', error);
    return null;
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
    await ensureUserProfileSchema();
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
        COALESCE(NULLIF(TRIM(hu.display_name), ''), hu.name) AS host_name,
        CASE WHEN b.status = 'confirmed' THEN hu.phone ELSE NULL END AS host_phone,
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
      LEFT JOIN users hu ON p.host_id = hu.id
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
  hostId?: string;
  basePrice: number;
  weekendPrice: number | null;
  cleaningFee: number;
  minPriceFloor: number | null;
  maxPriceCeiling: number | null;
  minNightsDefault: number;
  timezone: string;
  inventoryUnitId: string | null;
  inventoryUnitName: string | null;
  icalToken: string | null;
  siblingProperties: SiblingPropertySummary[];
  externalCalendars: ExternalCalendar[];
  overrides: CalendarDayOverride[];
  rules: PricingRule[];
  bookedRanges: BookedDateRange[];
}

export async function fetchPropertyPricingBundle(
  propertyId: string,
  options?: { throwOnError?: boolean }
): Promise<PropertyPricingBundle | null> {
  noStore();
  if (!propertyId || !UUID_REGEX.test(propertyId)) {
    return null;
  }

  try {
    await withDbRetry(() => ensureDynamicPricingSchema());

    const propRes = await withDbRetry(() => sql`
      SELECT
        p.id,
        p.host_id,
        p.price_per_night,
        p.weekend_price,
        COALESCE(p.cleaning_fee, 0) AS cleaning_fee,
        p.min_price_floor,
        p.max_price_ceiling,
        p.min_nights_default,
        p.timezone,
        p.inventory_unit_id,
        iu.name AS inventory_unit_name,
        iu.ical_token
      FROM properties p
      LEFT JOIN inventory_units iu ON p.inventory_unit_id = iu.id
      WHERE p.id = ${propertyId}
      LIMIT 1
    `);

    if (propRes.rows.length === 0) {
      return null;
    }

    const prop = propRes.rows[0];
    const unitId = prop.inventory_unit_id ? String(prop.inventory_unit_id) : null;

    // Lote 1: consultas principales (reducimos concurrencia simultánea para evitar timeouts en cold-start de Neon)
    const [ownOverridesRes, rulesRes, bookingsRes] = await Promise.all([
      withDbRetry(() => sql`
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
      `),
      withDbRetry(() => sql`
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
      `),
      withDbRetry(() =>
        unitId
          ? sql`
              SELECT DISTINCT b.id, b.start_date, b.end_date, bp.title AS booked_title
              FROM bookings b
              LEFT JOIN properties bp ON bp.id = b.property_id
              WHERE b.status != 'cancelled'
                AND b.end_date >= CURRENT_DATE
                AND (
                  b.property_id = ${propertyId}
                  OR b.inventory_unit_id = ${unitId}
                  OR bp.inventory_unit_id = ${unitId}
                )
              ORDER BY b.start_date ASC
            `
          : sql`
              SELECT id, start_date, end_date, NULL::text AS booked_title
              FROM bookings
              WHERE property_id = ${propertyId}
                AND status != 'cancelled'
                AND end_date >= CURRENT_DATE
              ORDER BY start_date ASC
            `
      ),
    ]);

    // Lote 2: datos de unidad compartida e iCal externo (solo si el alojamiento tiene unidad física vinculada)
    const [sharedBlocksRes, externalEventsRes, externalCalsRes, siblingsRes] = unitId
      ? await Promise.all([
        withDbRetry(() => sql`
            SELECT c.calendar_date, c.status, c.note
            FROM property_calendar_days c
            INNER JOIN properties cp ON cp.id = c.property_id
            WHERE cp.inventory_unit_id = ${unitId}
              AND c.property_id != ${propertyId}
              AND c.status IN ('blocked', 'hold')
              AND c.calendar_date >= CURRENT_DATE - INTERVAL '1 day'
            ORDER BY c.calendar_date ASC
          `),
        withDbRetry(() => sql`
            SELECT
              e.start_date,
              e.end_date,
              e.summary,
              ec.platform,
              ec.name AS calendar_name
            FROM external_calendar_events e
            INNER JOIN external_calendars ec ON ec.id = e.external_calendar_id
            WHERE e.inventory_unit_id = ${unitId}
              AND e.end_date >= CURRENT_DATE
            ORDER BY e.start_date ASC
          `),
        withDbRetry(() => sql`
            SELECT
              id,
              inventory_unit_id,
              platform,
              name,
              ical_url,
              last_synced_at,
              last_sync_status,
              last_sync_error,
              events_count
            FROM external_calendars
            WHERE inventory_unit_id = ${unitId}
            ORDER BY created_at ASC
          `),
        withDbRetry(() => sql`
            SELECT id, title, price_per_night, category
            FROM properties
            WHERE inventory_unit_id = ${unitId}
            ORDER BY created_at ASC
          `),
      ])
      : [
        { rows: [] as any[] },
        { rows: [] as any[] },
        { rows: [] as any[] },
        { rows: [] as any[] },
      ];

    const overrideMap = new Map<string, CalendarDayOverride>();
    for (const row of ownOverridesRes.rows) {
      const dateStr = formatSqlDateOnly(row.calendar_date);
      overrideMap.set(dateStr, {
        id: String(row.id),
        property_id: String(row.property_id),
        calendar_date: dateStr,
        status: (row.status || 'available') as CalendarDayOverride['status'],
        custom_price: row.custom_price !== null ? Number(row.custom_price) : null,
        min_stay: row.min_stay !== null ? Number(row.min_stay) : null,
        note: row.note ? String(row.note) : null,
      });
    }

    // Propagar bloqueos manuales desde versiones hermanas sin alterar precios propios
    for (const row of sharedBlocksRes.rows) {
      const dateStr = formatSqlDateOnly(row.calendar_date);
      const existing = overrideMap.get(dateStr);
      if (existing) {
        if (existing.status === 'available') {
          existing.status = (row.status || 'blocked') as CalendarDayOverride['status'];
          if (!existing.note && row.note) {
            existing.note = String(row.note);
          }
        }
      } else {
        overrideMap.set(dateStr, {
          property_id: propertyId,
          calendar_date: dateStr,
          status: (row.status || 'blocked') as CalendarDayOverride['status'],
          custom_price: null,
          min_stay: null,
          note: row.note ? String(row.note) : 'Bloqueado en calendario compartido',
        });
      }
    }

    const overrides = Array.from(overrideMap.values()).sort((a, b) =>
      a.calendar_date.localeCompare(b.calendar_date)
    );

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

    const ecoBookedRanges: BookedDateRange[] = bookingsRes.rows.map((row) => ({
      start_date: formatSqlDateOnly(row.start_date),
      end_date: formatSqlDateOnly(row.end_date),
      source: 'ecobooking',
      label: row.booked_title ? `Reserva EcoBooking (${row.booked_title})` : 'Reserva EcoBooking',
    }));

    const extBookedRanges: BookedDateRange[] = externalEventsRes.rows.map((row) => ({
      start_date: formatSqlDateOnly(row.start_date),
      end_date: formatSqlDateOnly(row.end_date),
      source: (row.platform || 'other') as ExternalCalendarPlatform,
      label: `${row.calendar_name || row.platform || 'Externo'}${row.summary ? ` · ${row.summary}` : ''}`,
    }));

    const bookedRanges: BookedDateRange[] = [...ecoBookedRanges, ...extBookedRanges].sort((a, b) =>
      a.start_date.localeCompare(b.start_date)
    );

    const externalCalendars: ExternalCalendar[] = externalCalsRes.rows.map((row) => ({
      id: String(row.id),
      inventory_unit_id: String(row.inventory_unit_id),
      platform: (row.platform || 'other') as ExternalCalendarPlatform,
      name: String(row.name || 'Calendario externo'),
      ical_url: String(row.ical_url),
      last_synced_at: row.last_synced_at ? new Date(row.last_synced_at).toISOString() : null,
      last_sync_status: (row.last_sync_status || 'pending') as ExternalCalendar['last_sync_status'],
      last_sync_error: row.last_sync_error ? String(row.last_sync_error) : null,
      events_count: Number(row.events_count) || 0,
    }));

    const siblingProperties: SiblingPropertySummary[] = siblingsRes.rows.map((row) => ({
      id: String(row.id),
      title: String(row.title),
      price_per_night: Number(row.price_per_night) || 0,
      category: String(row.category || ''),
    }));

    return {
      propertyId: String(prop.id),
      hostId: prop.host_id ? String(prop.host_id) : undefined,
      basePrice: Number(prop.price_per_night) || 0,
      weekendPrice: prop.weekend_price !== null && prop.weekend_price !== undefined ? Number(prop.weekend_price) : null,
      cleaningFee: Math.max(0, Number(prop.cleaning_fee) || 0),
      minPriceFloor: prop.min_price_floor !== null && prop.min_price_floor !== undefined ? Number(prop.min_price_floor) : null,
      maxPriceCeiling: prop.max_price_ceiling !== null && prop.max_price_ceiling !== undefined ? Number(prop.max_price_ceiling) : null,
      minNightsDefault: Number(prop.min_nights_default) || 1,
      timezone: String(prop.timezone || 'America/Bogota'),
      inventoryUnitId: unitId,
      inventoryUnitName: prop.inventory_unit_name ? String(prop.inventory_unit_name) : null,
      icalToken: prop.ical_token ? String(prop.ical_token) : null,
      siblingProperties,
      externalCalendars,
      overrides,
      rules,
      bookedRanges,
    };
  } catch (error) {
    console.error('Database Error in fetchPropertyPricingBundle:', error);
    if (options?.throwOnError) {
      throw error;
    }
    return null;
  }
}

