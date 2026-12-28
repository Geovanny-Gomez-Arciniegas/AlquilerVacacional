'use server';


import { sql } from '@vercel/postgres';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import bcrypt from 'bcryptjs';
import { signIn, signOut, auth } from '@/auth';
import {
  notifyPropertyIndexNow,
  submitAllSiteUrlsToIndexNow,
} from './indexnow';
import { autoTranslatePropertyFields } from './translate';
import { normalizeBedsConfig } from './beds';
import { fetchPropertyPricingBundle, fetchUserReviewEligibility } from './data';
import { calculateStayQuote } from './pricing-engine';
import { ensureDynamicPricingSchema } from './pricing-schema';
import { ensureUserProfileSchema } from './user-profile';
import { isFounderPromoHostName, normalizePhoneInput } from './phone';
import { recordBookingSystemMessage } from './messaging';
import { addDaysToDateString, formatDateSpanish, getNightsBetween } from './utils';
import { normalizeAmenityList } from './amenities';
import {
  generateIcalToken,
  syncExternalCalendarById,
  syncUnitExternalCalendars,
  validateExternalIcalUrl,
} from './ical';
import {
  CalendarDayStatus,
  ExternalCalendarPlatform,
  PricingAdjustmentType,
  PricingRuleConditions,
  PricingRuleType,
} from './definitions';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function assertHostHasPhone(hostId: string): Promise<void> {
  if (!hostId || !UUID_REGEX.test(hostId)) return;
  await ensureUserProfileSchema();
  const res = await sql`
    SELECT phone FROM users WHERE id = ${hostId} LIMIT 1
  `;
  const phone = String(res.rows[0]?.phone || '').trim();
  if (!phone) {
    throw new Error(
      'Como anfitrión debes registrar tu teléfono / WhatsApp en "Mi Perfil" (/perfil) antes de publicar un alojamiento.'
    );
  }
}

function toPgTextArray(items: string[]): string {
  const escaped = normalizeAmenityList(items).map(
    (item) => `"${item.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
  );
  return `{${escaped.join(',')}}`;
}

async function ensureInventoryUnitForProperty(propertyId: string): Promise<{
  unitId: string;
  unitName: string;
  icalToken: string;
}> {
  await ensureDynamicPricingSchema();

  const propRes = await sql`
    SELECT p.id, p.host_id, p.title, p.inventory_unit_id, iu.name AS unit_name, iu.ical_token
    FROM properties p
    LEFT JOIN inventory_units iu ON iu.id = p.inventory_unit_id
    WHERE p.id = ${propertyId}
    LIMIT 1
  `;

  if (propRes.rows.length === 0) {
    throw new Error('El alojamiento seleccionado no existe.');
  }

  const row = propRes.rows[0];
  if (row.inventory_unit_id && row.ical_token) {
    return {
      unitId: String(row.inventory_unit_id),
      unitName: String(row.unit_name || row.title),
      icalToken: String(row.ical_token),
    };
  }

  const unitName = String(row.title || 'Alojamiento compartido').slice(0, 150);
  const icalToken = generateIcalToken();
  const inserted = await sql`
    INSERT INTO inventory_units (host_id, name, ical_token)
    VALUES (${row.host_id}, ${unitName}, ${icalToken})
    RETURNING id, name, ical_token
  `;

  const unitId = String(inserted.rows[0].id);

  await sql`
    UPDATE properties
    SET inventory_unit_id = ${unitId}
    WHERE id = ${propertyId}
  `;

  // Asociar reservas activas existentes de esta propiedad al calendario maestro
  await sql`
    UPDATE bookings
    SET inventory_unit_id = ${unitId}
    WHERE property_id = ${propertyId}
      AND inventory_unit_id IS NULL
      AND status != 'cancelled'
  `;

  return {
    unitId,
    unitName: String(inserted.rows[0].name),
    icalToken: String(inserted.rows[0].ical_token),
  };
}

async function revalidatePropertyAndSiblings(propertyId: string, unitId?: string | null) {
  revalidatePath('/host');
  revalidatePath('/admin');
  revalidatePath('/');
  revalidatePath('/en');
  revalidatePath(`/alojamientos/${propertyId}`);
  revalidatePath(`/en/alojamientos/${propertyId}`);

  let resolvedUnitId = unitId ?? null;
  if (!resolvedUnitId && UUID_REGEX.test(propertyId)) {
    const unitRes = await sql`
      SELECT inventory_unit_id FROM properties WHERE id = ${propertyId} LIMIT 1
    `;
    resolvedUnitId = unitRes.rows[0]?.inventory_unit_id
      ? String(unitRes.rows[0].inventory_unit_id)
      : null;
  }

  if (resolvedUnitId) {
    const siblings = await sql`
      SELECT id FROM properties WHERE inventory_unit_id = ${resolvedUnitId}
    `;
    for (const sib of siblings.rows) {
      const sibId = String(sib.id);
      if (sibId !== propertyId) {
        revalidatePath(`/alojamientos/${sibId}`);
      }
    }
  }
}


const DEFAULT_IMAGES: Record<string, string> = {
  'Cabañas': 'https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?auto=format&fit=crop&w=800&q=80',
  'Casas': 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
  'Apartamentos': 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
  'Fincas': 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80',
  'Habitaciones': 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80',
};

export async function createProperty(formData: FormData, hostId: string) {
  const title = formData.get('title') as string;
  const rawTitleEn = ((formData.get('titleEn') as string) || '').trim() || null;
  const description = formData.get('description') as string;
  const rawDescriptionEn = ((formData.get('descriptionEn') as string) || '').trim() || null;
  const { titleEn, descriptionEn } = await autoTranslatePropertyFields({
    title,
    description,
    titleEn: rawTitleEn,
    descriptionEn: rawDescriptionEn,
  });
  const category = formData.get('category') as string;
  const location = formData.get('location') as string;
  const price = Math.max(1, Math.floor(Number(formData.get('price')) || 1));
  const cleaningFee = Math.max(0, Math.floor(Number(formData.get('cleaningFee')) || 0));
  const capacity = Math.max(1, Math.floor(Number(formData.get('capacity')) || 1));
  const bedrooms = Math.max(1, Math.floor(Number(formData.get('bedrooms')) || 1));
  const bathrooms = Math.max(1, Math.floor(Number(formData.get('bathrooms')) || 1));
  const amenities = formData.getAll('amenities') as string[];
  const bedsConfig = normalizeBedsConfig(formData.get('bedsConfig'));
  const useDefaultImage = formData.get('useDefaultImage') === 'true';
  const customImageUrl = formData.get('image') as string;
  const uploadedUrls = formData.getAll('imageUrls') as string[];

  let allImageUrls: string[] = [];
  if (uploadedUrls.length > 0) {
    allImageUrls = uploadedUrls;
  } else if (!useDefaultImage && customImageUrl) {
    allImageUrls = [customImageUrl];
  } else {
    allImageUrls = [DEFAULT_IMAGES[category] || DEFAULT_IMAGES['Cabañas']];
  }

  const city = location;
  const country = 'Colombia'; // Default para simplificar
  const rawAddress = (formData.get('address') as string) || '';
  const address = rawAddress.trim() || null;
  const rawLat = formData.get('latitude');
  const rawLng = formData.get('longitude');
  const parsedLat = rawLat !== null && rawLat !== '' ? Number(rawLat) : null;
  const parsedLng = rawLng !== null && rawLng !== '' ? Number(rawLng) : null;
  const latitude =
    parsedLat !== null && Number.isFinite(parsedLat) && parsedLat >= -90 && parsedLat <= 90
      ? parsedLat
      : null;
  const longitude =
    parsedLng !== null && Number.isFinite(parsedLng) && parsedLng >= -180 && parsedLng <= 180
      ? parsedLng
      : null;

  try {
    await ensureDynamicPricingSchema();

    // Resolver vinculación opcional a calendario maestro compartido
    const rawLinkPropertyId = String(formData.get('linkToPropertyId') || '').trim();
    const rawInventoryUnitId = String(formData.get('inventoryUnitId') || '').trim();
    let resolvedUnitId: string | null = null;

    if (rawLinkPropertyId && UUID_REGEX.test(rawLinkPropertyId)) {
      const sourceProp = await sql`
        SELECT id, host_id FROM properties WHERE id = ${rawLinkPropertyId} LIMIT 1
      `;
      if (sourceProp.rows.length > 0 && String(sourceProp.rows[0].host_id) === String(hostId)) {
        const unit = await ensureInventoryUnitForProperty(rawLinkPropertyId);
        resolvedUnitId = unit.unitId;
      }
    } else if (rawInventoryUnitId && UUID_REGEX.test(rawInventoryUnitId)) {
      const unitCheck = await sql`
        SELECT id FROM inventory_units WHERE id = ${rawInventoryUnitId} AND host_id = ${hostId} LIMIT 1
      `;
      if (unitCheck.rows.length > 0) {
        resolvedUnitId = String(unitCheck.rows[0].id);
      }
    }

    const isPublished = formData.get('isPublished') !== 'false';
    if (isPublished) {
      await assertHostHasPhone(hostId);
    }

    const insertedProperty = await sql`
      INSERT INTO properties (host_id, title, title_en, description, description_en, city, country, address, latitude, longitude, category, price_per_night, cleaning_fee, max_guests, bedrooms, bathrooms, amenities, beds_config, rating, inventory_unit_id, is_published)
      VALUES (${hostId}, ${title}, ${titleEn}, ${description}, ${descriptionEn}, ${city}, ${country}, ${address}, ${latitude}, ${longitude}, ${category}, ${price}, ${cleaningFee}, ${capacity}, ${bedrooms}, ${bathrooms}, ${toPgTextArray(amenities)}, ${JSON.stringify(bedsConfig)}::jsonb, 5.0, ${resolvedUnitId}, ${isPublished})
      RETURNING id
    `;

    const propertyId = insertedProperty.rows[0].id;

    // Insertar imágenes respetando el orden definido (la primera marcada como is_primary = true)
    for (let i = 0; i < allImageUrls.length; i++) {
      const isPrimary = i === 0;
      await sql`
        INSERT INTO images (property_id, url, is_primary, display_order)
        VALUES (${propertyId}, ${allImageUrls[i]}, ${isPrimary}, ${i})
      `;
    }

    await revalidatePropertyAndSiblings(propertyId, resolvedUnitId);

    if (isPublished) {
      after(async () => {
        await notifyPropertyIndexNow(String(propertyId));
      });
    }
  } catch (error: any) {
    console.error('Database Error:', error);
    throw new Error(error?.message || 'Failed to create property.');
  }
}

export async function updateProperty(id: string, formData: FormData) {
  const title = formData.get('title') as string;
  const hasTitleEn = formData.has('titleEn');
  const rawTitleEn = hasTitleEn ? ((formData.get('titleEn') as string) || '').trim() || null : undefined;
  const description = formData.get('description') as string;
  const hasDescriptionEn = formData.has('descriptionEn');
  const rawDescriptionEn = hasDescriptionEn
    ? ((formData.get('descriptionEn') as string) || '').trim() || null
    : undefined;

  const autoTranslated =
    (hasTitleEn && !rawTitleEn) || (hasDescriptionEn && !rawDescriptionEn)
      ? await autoTranslatePropertyFields({
        title,
        description,
        titleEn: hasTitleEn ? rawTitleEn : 'skip',
        descriptionEn: hasDescriptionEn ? rawDescriptionEn : 'skip',
      })
      : null;

  const titleEn = hasTitleEn ? rawTitleEn ?? autoTranslated?.titleEn ?? null : undefined;
  const descriptionEn = hasDescriptionEn
    ? rawDescriptionEn ?? autoTranslated?.descriptionEn ?? null
    : undefined;
  const category = formData.get('category') as string;
  const location = formData.get('location') as string;
  const price = Math.max(1, Math.floor(Number(formData.get('price')) || 1));
  const cleaningFee = Math.max(0, Math.floor(Number(formData.get('cleaningFee')) || 0));
  const capacity = Math.max(1, Math.floor(Number(formData.get('capacity')) || 1));
  const bedrooms = Math.max(1, Math.floor(Number(formData.get('bedrooms')) || 1));
  const bathrooms = Math.max(1, Math.floor(Number(formData.get('bathrooms')) || 1));
  const amenities = formData.getAll('amenities') as string[];
  const hasBedsConfig = formData.has('bedsConfig');
  const bedsConfig = hasBedsConfig ? normalizeBedsConfig(formData.get('bedsConfig')) : undefined;
  const useDefaultImage = formData.get('useDefaultImage') === 'true';
  const customImageUrl = formData.get('image') as string;
  const uploadedUrls = formData.getAll('imageUrls') as string[];

  let allImageUrls: string[] = [];
  if (uploadedUrls.length > 0) {
    allImageUrls = uploadedUrls;
  } else if (!useDefaultImage && customImageUrl) {
    allImageUrls = [customImageUrl];
  } else if (useDefaultImage) {
    allImageUrls = [DEFAULT_IMAGES[category] || DEFAULT_IMAGES['Cabañas']];
  }

  const city = location;
  const country = 'Colombia'; // Default para simplificar
  const rawAddress = (formData.get('address') as string) || '';
  const address = rawAddress.trim() || null;
  const rawLat = formData.get('latitude');
  const rawLng = formData.get('longitude');
  const parsedLat = rawLat !== null && rawLat !== '' ? Number(rawLat) : null;
  const parsedLng = rawLng !== null && rawLng !== '' ? Number(rawLng) : null;
  const latitude =
    parsedLat !== null && Number.isFinite(parsedLat) && parsedLat >= -90 && parsedLat <= 90
      ? parsedLat
      : null;
  const longitude =
    parsedLng !== null && Number.isFinite(parsedLng) && parsedLng >= -180 && parsedLng <= 180
      ? parsedLng
      : null;

  try {
    await ensureDynamicPricingSchema();

    const currentPropRes = await sql`
      SELECT host_id, inventory_unit_id FROM properties WHERE id = ${id} LIMIT 1
    `;
    const currentHostId = currentPropRes.rows[0]?.host_id
      ? String(currentPropRes.rows[0].host_id)
      : null;
    const previousUnitId = currentPropRes.rows[0]?.inventory_unit_id
      ? String(currentPropRes.rows[0].inventory_unit_id)
      : null;

    const calendarLinkMode = String(formData.get('calendarLinkMode') || 'keep');
    const rawLinkPropertyId = String(formData.get('linkToPropertyId') || '').trim();
    const rawInventoryUnitId = String(formData.get('inventoryUnitId') || '').trim();

    let nextUnitId: string | null = previousUnitId;
    if (calendarLinkMode === 'independent') {
      nextUnitId = null;
    } else if (calendarLinkMode === 'link_property' && rawLinkPropertyId && UUID_REGEX.test(rawLinkPropertyId) && rawLinkPropertyId !== id) {
      const targetProp = await sql`
        SELECT id, host_id FROM properties WHERE id = ${rawLinkPropertyId} LIMIT 1
      `;
      if (targetProp.rows.length > 0 && (!currentHostId || String(targetProp.rows[0].host_id) === currentHostId)) {
        const unit = await ensureInventoryUnitForProperty(rawLinkPropertyId);
        nextUnitId = unit.unitId;
      }
    } else if (calendarLinkMode === 'link_unit' && rawInventoryUnitId && UUID_REGEX.test(rawInventoryUnitId)) {
      const unitCheck = await sql`
        SELECT id FROM inventory_units WHERE id = ${rawInventoryUnitId} LIMIT 1
      `;
      if (unitCheck.rows.length > 0) {
        nextUnitId = String(unitCheck.rows[0].id);
      }
    }

    // Si cambia de unidad compartida, verificar que no existan reservas futuras superpuestas con el grupo destino
    if (nextUnitId && nextUnitId !== previousUnitId) {
      const conflictCheck = await sql`
        SELECT 1
        FROM bookings b1
        INNER JOIN bookings b2
          ON b2.status != 'cancelled'
         AND b2.end_date >= CURRENT_DATE
         AND b1.start_date < b2.end_date
         AND b1.end_date > b2.start_date
        LEFT JOIN properties bp2 ON bp2.id = b2.property_id
        WHERE b1.property_id = ${id}
          AND b1.status != 'cancelled'
          AND b1.end_date >= CURRENT_DATE
          AND b2.property_id != ${id}
          AND (b2.inventory_unit_id = ${nextUnitId} OR bp2.inventory_unit_id = ${nextUnitId})
        LIMIT 1
      `;
      if (conflictCheck.rows.length > 0) {
        throw new Error(
          'No se puede vincular al calendario compartido porque ya existen reservas futuras superpuestas entre ambas versiones.'
        );
      }
    }

    const rawIsPublished = formData.get('isPublished');
    const nextIsPublished =
      rawIsPublished !== null ? rawIsPublished !== 'false' : null;

    if (nextIsPublished === true && currentHostId) {
      await assertHostHasPhone(currentHostId);
    }

    await sql`
      UPDATE properties
      SET 
        title = ${title},
        title_en = CASE WHEN ${hasTitleEn} THEN ${titleEn ?? null} ELSE title_en END,
        description = ${description},
        description_en = CASE WHEN ${hasDescriptionEn} THEN ${descriptionEn ?? null} ELSE description_en END,
        city = ${city},
        country = ${country},
        address = ${address},
        latitude = ${latitude},
        longitude = ${longitude},
        category = ${category},
        price_per_night = ${price},
        cleaning_fee = ${cleaningFee},
        max_guests = ${capacity},
        bedrooms = ${bedrooms},
        bathrooms = ${bathrooms},
        amenities = ${toPgTextArray(amenities)},
        beds_config = CASE WHEN ${hasBedsConfig} THEN ${JSON.stringify(bedsConfig ?? {})}::jsonb ELSE beds_config END,
        inventory_unit_id = ${nextUnitId},
        is_published = COALESCE(${nextIsPublished}, is_published)
      WHERE id = ${id}
    `;

    // Sincronizar inventory_unit_id en reservas activas de esta propiedad cuando cambia su vinculación
    if (nextUnitId !== previousUnitId) {
      await sql`
        UPDATE bookings
        SET inventory_unit_id = ${nextUnitId}
        WHERE property_id = ${id}
          AND status != 'cancelled'
          AND end_date >= CURRENT_DATE
      `;
    }

    if (allImageUrls.length > 0) {
      await sql`DELETE FROM images WHERE property_id = ${id}`;
      for (let i = 0; i < allImageUrls.length; i++) {
        const isPrimary = i === 0;
        await sql`
          INSERT INTO images (property_id, url, is_primary, display_order)
          VALUES (${id}, ${allImageUrls[i]}, ${isPrimary}, ${i})
        `;
      }
    }

    await revalidatePropertyAndSiblings(id, nextUnitId);
    if (previousUnitId && previousUnitId !== nextUnitId) {
      await revalidatePropertyAndSiblings(id, previousUnitId);
    }

    after(async () => {
      await notifyPropertyIndexNow(id);
    });
  } catch (error: any) {
    console.error('Database Error:', error);
    throw new Error(error?.message || 'Failed to update property.');
  }
}


export async function togglePropertyPublish(propertyId: string, isPublished: boolean) {
  await assertHostCanManageProperty(propertyId);
  await ensureDynamicPricingSchema();

  if (isPublished) {
    const propRes = await sql`SELECT host_id FROM properties WHERE id = ${propertyId} LIMIT 1`;
    const propHostId = String(propRes.rows[0]?.host_id || '');
    if (propHostId) {
      await assertHostHasPhone(propHostId);
    }
  }

  await sql`
    UPDATE properties
    SET is_published = ${isPublished}
    WHERE id = ${propertyId}
  `;

  await revalidatePropertyAndSiblings(propertyId);

  after(async () => {
    await notifyPropertyIndexNow(propertyId);
  });

  return { success: true, isPublished };
}

export async function triggerIndexNowSync() {
  const session = await auth();
  const role = (session?.user as any)?.role;
  if (!session?.user || role !== 'admin') {
    throw new Error('Solo los administradores pueden sincronizar IndexNow.');
  }

  return submitAllSiteUrlsToIndexNow();
}

export async function deleteProperty(id: string) {
  try {
    // Eliminar registros relacionados explícitamente para evitar errores de llave foránea 
    // en bases de datos antiguas que no tengan ON DELETE CASCADE.
    await sql`DELETE FROM images WHERE property_id = ${id}`;
    await sql`DELETE FROM bookings WHERE property_id = ${id}`;
    await sql`DELETE FROM reviews WHERE property_id = ${id}`;

    // Finalmente, eliminar la propiedad
    await sql`DELETE FROM properties WHERE id = ${id}`;

    revalidatePath('/host');
    revalidatePath('/admin');
    revalidatePath('/');

    after(async () => {
      await notifyPropertyIndexNow(id);
    });
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to delete property.');
  }
}

export async function simulateBooking(hostId: string) {
  try {
    // 1. Get a random property for this host
    const propertiesData = await sql`SELECT id, price_per_night FROM properties WHERE host_id = ${hostId}`;
    if (propertiesData.rows.length === 0) return;

    const randomProp = propertiesData.rows[Math.floor(Math.random() * propertiesData.rows.length)];

    // 2. Get a random guest (just get any user who is a guest)
    const guestsData = await sql`SELECT id FROM users WHERE role = 'guest' LIMIT 10`;
    let guestId = null;
    if (guestsData.rows.length > 0) {
      guestId = guestsData.rows[Math.floor(Math.random() * guestsData.rows.length)].id;
    } else {
      // If no guest found, just pick any user
      const usersData = await sql`SELECT id FROM users LIMIT 10`;
      if (usersData.rows.length > 0) {
        guestId = usersData.rows[Math.floor(Math.random() * usersData.rows.length)].id;
      }
    }

    if (!guestId) return;

    // 3. Generate random nights and dates
    const nights = Math.floor(Math.random() * 5) + 2;
    const totalPrice = randomProp.price_per_night * nights;

    const today = new Date();
    const futureDays = Math.floor(Math.random() * 15) + 1;
    const checkInDate = new Date(today);
    checkInDate.setDate(today.getDate() + futureDays);
    const checkOutDate = new Date(checkInDate);
    checkOutDate.setDate(checkInDate.getDate() + nights);

    const padZero = (n: number) => String(n).padStart(2, '0');
    const formatDate = (d: Date) => `${d.getFullYear()}-${padZero(d.getMonth() + 1)}-${padZero(d.getDate())}`;

    const statuses = ['confirmed', 'pending', 'cancelled'];
    const status = statuses[Math.floor(Math.random() * statuses.length)];

    await sql`
      INSERT INTO bookings (property_id, guest_id, start_date, end_date, total_price, status)
      VALUES (${randomProp.id}, ${guestId}, ${formatDate(checkInDate)}, ${formatDate(checkOutDate)}, ${totalPrice}, ${status})
    `;

    revalidatePath('/host');
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to simulate booking.');
  }
}

export async function createBooking(formData: FormData) {
  const propertyId = formData.get('propertyId') as string;
  const startDate = formData.get('startDate') as string;
  const endDate = formData.get('endDate') as string;
  const fallbackTotalPrice = Number(formData.get('totalPrice'));
  let guestId = formData.get('guestId') as string;

  const bogotaToday = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
  }).format(new Date());

  if (!startDate || !endDate || startDate < bogotaToday || endDate <= startDate) {
    throw new Error('Fechas de reserva inválidas.');
  }

  // Si el alojamiento tiene calendarios externos (Airbnb/Booking/Vrbo), hacer refresco rápido si lleva >5 min sin sincronizar
  await ensureDynamicPricingSchema();
  const unitLookup = await sql`
    SELECT inventory_unit_id, COALESCE(is_published, true) AS is_published
    FROM properties
    WHERE id = ${propertyId}
    LIMIT 1
  `;
  if (unitLookup.rows.length === 0) {
    throw new Error('El alojamiento seleccionado no existe.');
  }
  if (!unitLookup.rows[0].is_published) {
    throw new Error('Este alojamiento aún está en borrador y no está disponible para reservas.');
  }
  const bookingUnitId = unitLookup.rows[0]?.inventory_unit_id
    ? String(unitLookup.rows[0].inventory_unit_id)
    : null;

  if (bookingUnitId) {
    await syncUnitExternalCalendars(bookingUnitId, { minIntervalSeconds: 300 }).catch((err) => {
      console.warn('Sincronización previa a reserva omitida:', err?.message || err);
    });
  }

  // Recalcular tarifa dinámica y disponibilidad compartida de forma autoritativa en servidor
  const pricingBundle = await fetchPropertyPricingBundle(propertyId);
  if (!pricingBundle) {
    throw new Error('El alojamiento seleccionado no existe.');
  }

  const quote = calculateStayQuote(startDate, endDate, bogotaToday, {
    basePrice: pricingBundle.basePrice,
    weekendPrice: pricingBundle.weekendPrice,
    cleaningFee: pricingBundle.cleaningFee,
    minPriceFloor: pricingBundle.minPriceFloor,
    maxPriceCeiling: pricingBundle.maxPriceCeiling,
    minNightsDefault: pricingBundle.minNightsDefault,
    overrides: pricingBundle.overrides,
    rules: pricingBundle.rules,
    bookedRanges: pricingBundle.bookedRanges,
  });

  if (!quote.isAvailable || quote.validationError) {
    throw new Error(quote.validationError || 'Las fechas seleccionadas no están disponibles.');
  }

  const authoritativeTotalPrice =
    quote.totalPrice > 0 ? quote.totalPrice : Math.max(1, fallbackTotalPrice || 1);
  const authoritativeCleaningFee = quote.cleaningFee;
  const authoritativePlatformFeeRate = quote.platformFeeRate;
  const authoritativePlatformFee = quote.platformFee;
  const authoritativeHostPayout = quote.hostPayout;

  if (!guestId) {
    const session = await auth();
    if (session?.user?.email) {
      const userResult = await sql`SELECT id FROM users WHERE email = ${session.user.email} LIMIT 1`;
      if (userResult.rows.length > 0) {
        guestId = userResult.rows[0].id;
      }
    }
  }

  if (!guestId) {
    const guestUser = await sql`SELECT id FROM users WHERE role = 'guest' LIMIT 1`;
    guestId = guestUser.rows.length > 0 ? guestUser.rows[0].id : 'e8b995cd-4567-4dc2-bccd-671e3db4a451';
  }

  try {
    const inserted = await sql`
      INSERT INTO bookings (
        property_id,
        inventory_unit_id,
        guest_id,
        start_date,
        end_date,
        total_price,
        cleaning_fee,
        platform_fee_rate,
        platform_fee,
        host_payout,
        status
      )
      VALUES (
        ${propertyId},
        ${bookingUnitId},
        ${guestId},
        ${startDate},
        ${endDate},
        ${authoritativeTotalPrice},
        ${authoritativeCleaningFee},
        ${authoritativePlatformFeeRate},
        ${authoritativePlatformFee},
        ${authoritativeHostPayout},
        'confirmed'
      )
      RETURNING id
    `;

    const bookingId = inserted.rows[0]?.id;

    // Congelar el precio de cada noche en booking_nights para auditoría histórica inmutable
    if (bookingId && quote.nightlyBreakdown.length > 0) {
      for (const night of quote.nightlyBreakdown) {
        await sql`
          INSERT INTO booking_nights (booking_id, calendar_date, base_price, final_price, applied_rule_label)
          VALUES (${bookingId}, ${night.date}, ${night.basePrice}, ${night.finalPrice}, ${night.appliedRuleLabel})
          ON CONFLICT (booking_id, calendar_date) DO NOTHING
        `;
      }
    }

    if (bookingId) {
      const formattedTotal = new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: 'COP',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(authoritativeTotalPrice);

      await recordBookingSystemMessage({
        propertyId,
        guestId,
        bookingId: String(bookingId),
        systemText: `✅ Reserva confirmada del ${formatDateSpanish(startDate)} al ${formatDateSpanish(endDate)} · Total: ${formattedTotal}. Ya pueden coordinar la llegada y detalles de la estadía por este chat.`,
      });
    }

    revalidatePath('/mis-reservas');
    revalidatePath('/mensajes');
    await revalidatePropertyAndSiblings(propertyId, bookingUnitId);
    return { success: true, totalPrice: authoritativeTotalPrice };
  } catch (error: any) {
    // 23P01 = exclusion_violation (doble reserva bloqueada por el constraint GiST en PostgreSQL)
    if (error?.code === '23P01') {
      throw new Error('Lo sentimos, estas fechas acaban de ser reservadas por otro huésped.');
    }
    console.error('Database Error:', error);
    throw new Error('No se pudo completar la reserva. Inténtalo de nuevo.');
  }
}

export async function cancelBooking(bookingId: string) {
  try {
    const bookingRes = await sql`
      SELECT property_id, guest_id, inventory_unit_id, start_date, end_date
      FROM bookings
      WHERE id = ${bookingId}
      LIMIT 1
    `;
    const propId = bookingRes.rows[0]?.property_id ? String(bookingRes.rows[0].property_id) : null;
    const guestId = bookingRes.rows[0]?.guest_id ? String(bookingRes.rows[0].guest_id) : null;
    const unitId = bookingRes.rows[0]?.inventory_unit_id ? String(bookingRes.rows[0].inventory_unit_id) : null;

    await sql`
      UPDATE bookings
      SET status = 'cancelled'
      WHERE id = ${bookingId}
    `;

    if (propId && guestId) {
      const startStr = bookingRes.rows[0]?.start_date
        ? formatDateSpanish(
          bookingRes.rows[0].start_date instanceof Date
            ? bookingRes.rows[0].start_date.toISOString().split('T')[0]
            : String(bookingRes.rows[0].start_date).split('T')[0]
        )
        : '';
      const endStr = bookingRes.rows[0]?.end_date
        ? formatDateSpanish(
          bookingRes.rows[0].end_date instanceof Date
            ? bookingRes.rows[0].end_date.toISOString().split('T')[0]
            : String(bookingRes.rows[0].end_date).split('T')[0]
        )
        : '';

      await recordBookingSystemMessage({
        propertyId: propId,
        guestId,
        bookingId,
        systemText: startStr && endStr
          ? `❌ La reserva del ${startStr} al ${endStr} fue cancelada.`
          : '❌ La reserva fue cancelada.',
      });
    }

    revalidatePath('/mis-reservas');
    revalidatePath('/mensajes');
    if (propId) {
      await revalidatePropertyAndSiblings(propId, unitId);
    } else {
      revalidatePath('/host');
    }
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to cancel booking.');
  }
}

export async function createReview(
  formData: FormData
): Promise<{ ok: boolean; error?: string }> {
  const session = await auth();
  if (!session?.user) {
    return {
      ok: false,
      error: 'Debes iniciar sesión para publicar una reseña.',
    };
  }

  let guestId = String((session.user as { id?: string }).id || '');
  if (!guestId && session.user.email) {
    const userRes = await sql`
      SELECT id FROM users WHERE email = ${session.user.email} LIMIT 1
    `;
    guestId = String(userRes.rows[0]?.id || '');
  }

  if (!guestId) {
    return {
      ok: false,
      error: 'No se pudo verificar tu cuenta de usuario.',
    };
  }

  const propertyId = String(formData.get('propertyId') || '').trim();
  const rating = Math.round(Number(formData.get('rating')));
  const comment = String(formData.get('comment') || '').trim();

  if (!UUID_REGEX.test(propertyId)) {
    return { ok: false, error: 'Alojamiento inválido.' };
  }

  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: 'La calificación debe estar entre 1 y 5 estrellas.' };
  }

  if (comment.length < 3 || comment.length > 2000) {
    return {
      ok: false,
      error: 'El comentario debe tener entre 3 y 2000 caracteres.',
    };
  }

  const eligibility = await fetchUserReviewEligibility(propertyId, guestId);
  if (!eligibility.canReview) {
    const errorMap: Record<string, string> = {
      not_logged_in: 'Debes iniciar sesión para publicar una reseña.',
      stay_not_finished:
        'Podrás publicar tu reseña cuando finalice tu estadía (después del check-out).',
      already_reviewed:
        'Ya publicaste una reseña para tu estadía en este alojamiento.',
      no_completed_stay:
        'Solo los huéspedes con una reserva confirmada y finalizada pueden dejar reseñas.',
    };
    return {
      ok: false,
      error:
        errorMap[eligibility.reason] ||
        'No cumples los requisitos para reseñar este alojamiento.',
    };
  }

  try {
    await sql`
      INSERT INTO reviews (property_id, guest_id, rating, comment)
      VALUES (${propertyId}, ${guestId}, ${rating}, ${comment})
    `;

    const avgData = await sql`
      SELECT AVG(rating) as avg_rating FROM reviews WHERE property_id = ${propertyId}
    `;
    const newAvg = Number(avgData.rows[0].avg_rating) || rating;

    await sql`
      UPDATE properties
      SET rating = ${newAvg}
      WHERE id = ${propertyId}
    `;

    revalidatePath(`/alojamientos/${propertyId}`);
    revalidatePath(`/en/alojamientos/${propertyId}`);
    revalidatePath('/');
    revalidatePath('/en');
    return { ok: true };
  } catch (error) {
    console.error('Database Error:', error);
    return {
      ok: false,
      error: 'Ocurrió un error al publicar tu reseña. Inténtalo de nuevo.',
    };
  }
}

const ALLOW_HOST_REGISTRATION = false;

export async function registerUser(formData: FormData) {
  const rawName = (formData.get('name') as string) || '';
  const rawEmail = (formData.get('email') as string) || '';
  const password = (formData.get('password') as string) || '';
  const rawRole = (formData.get('role') as string) || 'guest';
  const rawPhoneCountry = ((formData.get('phoneCountry') as string) || '+57').trim();
  const rawPhoneNumber = ((formData.get('phoneNumber') as string) || '').trim();

  if (!ALLOW_HOST_REGISTRATION && rawRole === 'host') {
    return {
      error: 'El registro de nuevos anfitriones está temporalmente deshabilitado.',
    };
  }

  const name = rawName.trim();
  const email = rawEmail.trim().toLowerCase();
  const role = rawRole === 'host' ? 'host' : 'guest';

  if (!name || !email || !password) {
    return { error: 'Por favor completa todos los campos obligatorios.' };
  }

  if (password.length < 6) {
    return { error: 'La contraseña debe tener al menos 6 caracteres.' };
  }

  let normalizedPhone: string | null = null;
  if (role === 'host') {
    normalizedPhone = normalizePhoneInput(rawPhoneCountry, rawPhoneNumber);
    if (!normalizedPhone) {
      return {
        error: 'El número de teléfono / WhatsApp es obligatorio para los anfitriones.',
      };
    }
  } else if (rawPhoneNumber) {
    normalizedPhone = normalizePhoneInput(rawPhoneCountry, rawPhoneNumber);
    if (!normalizedPhone) {
      return {
        error: 'Ingresa un número de teléfono válido (solo dígitos locales).',
      };
    }
  }

  try {
    await ensureUserProfileSchema();
    const existingUser = await sql`
      SELECT id FROM users WHERE LOWER(email) = ${email} LIMIT 1
    `;
    if (existingUser.rows.length > 0) {
      return { error: 'Este correo electrónico ya está registrado. Intenta iniciar sesión.' };
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const inserted = await sql`
      INSERT INTO users (name, email, password, role, phone, phone_country)
      VALUES (${name}, ${email}, ${hashedPassword}, ${role}, ${normalizedPhone}, ${rawPhoneCountry})
      ON CONFLICT (email) DO NOTHING
      RETURNING id
    `;

    if (inserted.rows.length === 0) {
      return { error: 'Este correo electrónico ya está registrado. Intenta iniciar sesión.' };
    }

    return { success: true };
  } catch (error: any) {
    if (error?.code === '23505') {
      return { error: 'Este correo electrónico ya está registrado. Intenta iniciar sesión.' };
    }
    console.error('Error al registrar usuario:', error);
    return { error: 'Ocurrió un error al crear la cuenta. Inténtalo de nuevo.' };
  }
}

async function resolveAuthenticatedUserRow() {
  const session = await auth();
  if (!session?.user) {
    return null;
  }
  await ensureUserProfileSchema();

  const sessionId = String((session.user as { id?: string }).id || '');
  if (sessionId && UUID_REGEX.test(sessionId)) {
    const byId = await sql`
      SELECT id, name, email, password, role, phone, phone_country, display_name, bio, COALESCE(allow_public_whatsapp, false) AS allow_public_whatsapp
      FROM users
      WHERE id = ${sessionId}
      LIMIT 1
    `;
    if (byId.rows[0]) return byId.rows[0];
  }

  if (session.user.email) {
    const normalizedEmail = session.user.email.trim().toLowerCase();
    const byEmail = await sql`
      SELECT id, name, email, password, role, phone, phone_country, display_name, bio, COALESCE(allow_public_whatsapp, false) AS allow_public_whatsapp
      FROM users
      WHERE LOWER(email) = ${normalizedEmail}
      LIMIT 1
    `;
    if (byEmail.rows[0]) return byEmail.rows[0];
  }

  return null;
}

export async function updateUserProfile(formData: FormData): Promise<{
  ok: boolean;
  errorCode?:
    | 'unauthorized'
    | 'invalid_name'
    | 'invalid_email'
    | 'email_taken'
    | 'phone_required_host'
    | 'invalid_phone'
    | 'server_error';
}> {
  try {
    const currentUser = await resolveAuthenticatedUserRow();
    if (!currentUser) {
      return { ok: false, errorCode: 'unauthorized' };
    }

    const userId = String(currentUser.id);
    const role = String(currentUser.role || 'guest');
    const isHostOrAdmin = role === 'host' || role === 'admin';
    const isFounder = isFounderPromoHostName(String(currentUser.name || ''));

    const name = String(formData.get('name') || '').trim();
    const email = String(formData.get('email') || '').trim().toLowerCase();
    const phoneCountry = String(formData.get('phoneCountry') || '+57').trim() || '+57';
    const phoneNumber = String(formData.get('phoneNumber') || '').trim();
    const displayNameRaw = String(formData.get('displayName') || '').trim();
    const bioRaw = String(formData.get('bio') || '').trim();

    if (name.length < 2) {
      return { ok: false, errorCode: 'invalid_name' };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return { ok: false, errorCode: 'invalid_email' };
    }

    const duplicateEmail = await sql`
      SELECT id FROM users WHERE LOWER(email) = ${email} AND id != ${userId} LIMIT 1
    `;
    if (duplicateEmail.rows.length > 0) {
      return { ok: false, errorCode: 'email_taken' };
    }

    let normalizedPhone: string | null = null;
    const mustRequirePhone = role === 'host' || isFounder;
    if (mustRequirePhone) {
      normalizedPhone = normalizePhoneInput(phoneCountry, phoneNumber);
      if (!normalizedPhone) {
        return { ok: false, errorCode: 'phone_required_host' };
      }
    } else if (phoneNumber) {
      normalizedPhone = normalizePhoneInput(phoneCountry, phoneNumber);
      if (!normalizedPhone) {
        return { ok: false, errorCode: 'invalid_phone' };
      }
    }

    const displayName = isHostOrAdmin ? (displayNameRaw.slice(0, 150) || null) : null;
    const bio = isHostOrAdmin ? (bioRaw.slice(0, 600) || null) : null;

    const canConfigurePromoWhatsapp =
      isFounder || role === 'admin' || Boolean(currentUser.allow_public_whatsapp);
    const nextAllowPublicWhatsapp = canConfigurePromoWhatsapp
      ? formData.has('allowPublicWhatsapp')
        ? formData.get('allowPublicWhatsapp') === 'true'
        : Boolean(currentUser.allow_public_whatsapp)
      : false;

    await sql`
      UPDATE users
      SET
        name = ${name},
        email = ${email},
        phone = ${normalizedPhone},
        phone_country = ${phoneCountry},
        display_name = ${displayName},
        bio = ${bio},
        allow_public_whatsapp = ${nextAllowPublicWhatsapp},
        updated_at = NOW()
      WHERE id = ${userId}
    `;

    revalidatePath('/perfil');
    revalidatePath('/host');
    revalidatePath('/mis-reservas');
    revalidatePath('/');
    revalidatePath('/en');

    return { ok: true };
  } catch (error) {
    console.error('Error updating user profile:', error);
    return { ok: false, errorCode: 'server_error' };
  }
}

export async function changeUserPassword(formData: FormData): Promise<{
  ok: boolean;
  errorCode?:
    | 'unauthorized'
    | 'wrong_current_password'
    | 'password_too_short'
    | 'passwords_mismatch'
    | 'same_password'
    | 'server_error';
}> {
  try {
    const currentUser = await resolveAuthenticatedUserRow();
    if (!currentUser || !currentUser.password) {
      return { ok: false, errorCode: 'unauthorized' };
    }

    const currentPassword = String(formData.get('currentPassword') || '');
    const newPassword = String(formData.get('newPassword') || '');
    const confirmPassword = String(formData.get('confirmPassword') || '');

    const matchesCurrent = await bcrypt.compare(
      currentPassword,
      String(currentUser.password)
    );
    if (!matchesCurrent) {
      return { ok: false, errorCode: 'wrong_current_password' };
    }

    if (newPassword.length < 8) {
      return { ok: false, errorCode: 'password_too_short' };
    }

    if (newPassword !== confirmPassword) {
      return { ok: false, errorCode: 'passwords_mismatch' };
    }

    const isSameAsOld = await bcrypt.compare(
      newPassword,
      String(currentUser.password)
    );
    if (isSameAsOld) {
      return { ok: false, errorCode: 'same_password' };
    }

    const hashedNew = await bcrypt.hash(newPassword, 10);
    await sql`
      UPDATE users
      SET password = ${hashedNew}, updated_at = NOW()
      WHERE id = ${String(currentUser.id)}
    `;

    revalidatePath('/perfil');
    return { ok: true };
  } catch (error) {
    console.error('Error changing password:', error);
    return { ok: false, errorCode: 'server_error' };
  }
}

export async function authenticate(
  prevState: string | undefined,
  formData: FormData,
) {
  try {
    if (!formData.get('redirectTo')) {
      formData.append('redirectTo', '/?welcome=1');
    }
    await signIn('credentials', formData);
  } catch (error: any) {
    if (error?.type === 'CredentialsSignin' || error?.message?.includes('CredentialsSignin')) {
      return 'Credenciales inválidas. Verifica tu correo y contraseña.';
    }
    throw error;
  }
}

export async function logoutUser() {
  await signOut({ redirectTo: '/' });
}

// ==========================================
// DYNAMIC PRICING & HOST CALENDAR ACTIONS
// ==========================================

async function assertHostCanManageProperty(propertyId: string) {
  const session = await auth();
  if (!session?.user) {
    throw new Error('No autorizado.');
  }
  const role = (session.user as any).role;
  if (role === 'admin') return;

  let userId = String((session.user as any).id || '');
  if (!userId && session.user.email) {
    const userRes = await sql`SELECT id FROM users WHERE email = ${session.user.email} LIMIT 1`;
    userId = String(userRes.rows[0]?.id || '');
  }

  const propRes = await sql`SELECT host_id FROM properties WHERE id = ${propertyId} LIMIT 1`;
  if (propRes.rows.length === 0 || String(propRes.rows[0].host_id) !== userId) {
    throw new Error('No tienes permisos para modificar los precios de este alojamiento.');
  }
}

export async function updatePropertyPricingConfig(
  propertyId: string,
  config: {
    basePrice: number;
    weekendPrice?: number | null;
    cleaningFee?: number | null;
    minPriceFloor?: number | null;
    maxPriceCeiling?: number | null;
    minNightsDefault?: number;
  }
) {
  await assertHostCanManageProperty(propertyId);
  await ensureDynamicPricingSchema();

  const basePrice = Math.max(1, Math.floor(Number(config.basePrice) || 1));
  const weekendPrice =
    config.weekendPrice && Number(config.weekendPrice) > 0
      ? Math.floor(Number(config.weekendPrice))
      : null;
  const cleaningFee = Math.max(0, Math.floor(Number(config.cleaningFee) || 0));
  const minPriceFloor =
    config.minPriceFloor && Number(config.minPriceFloor) > 0
      ? Math.floor(Number(config.minPriceFloor))
      : null;
  const maxPriceCeiling =
    config.maxPriceCeiling && Number(config.maxPriceCeiling) > 0
      ? Math.floor(Number(config.maxPriceCeiling))
      : null;
  const minNightsDefault = Math.max(1, Math.floor(Number(config.minNightsDefault) || 1));

  if (minPriceFloor && maxPriceCeiling && maxPriceCeiling < minPriceFloor) {
    throw new Error('El precio máximo no puede ser inferior al precio mínimo de protección.');
  }

  await sql`
    UPDATE properties
    SET
      price_per_night = ${basePrice},
      weekend_price = ${weekendPrice},
      cleaning_fee = ${cleaningFee},
      min_price_floor = ${minPriceFloor},
      max_price_ceiling = ${maxPriceCeiling},
      min_nights_default = ${minNightsDefault}
    WHERE id = ${propertyId}
  `;

  revalidatePath('/host');
  revalidatePath(`/alojamientos/${propertyId}`);
  revalidatePath('/');
  return { success: true };
}

export async function upsertCalendarDateRange(
  propertyId: string,
  payload: {
    startDate: string;
    endDate: string; // Inclusivo para selección del anfitrión
    status: CalendarDayStatus;
    customPrice: number | null;
    minStay: number | null;
    note?: string;
    clearOverrides?: boolean;
  }
) {
  await assertHostCanManageProperty(propertyId);
  await ensureDynamicPricingSchema();

  const { startDate, endDate, status, customPrice, minStay, note, clearOverrides } = payload;
  if (!startDate || !endDate || endDate < startDate) {
    throw new Error('Rango de fechas inválido.');
  }

  // Inclusivo: si startDate === endDate, actualiza 1 día; límite de seguridad 180 días por operación
  const totalDays = getNightsBetween(startDate, endDate) + 1;
  if (totalDays > 180) {
    throw new Error('Puedes editar hasta 180 días a la vez.');
  }

  const propUnitRes = await sql`
    SELECT inventory_unit_id FROM properties WHERE id = ${propertyId} LIMIT 1
  `;
  const unitId = propUnitRes.rows[0]?.inventory_unit_id
    ? String(propUnitRes.rows[0].inventory_unit_id)
    : null;

  const siblingIds: string[] = [];
  if (unitId) {
    const sibRes = await sql`
      SELECT id FROM properties WHERE inventory_unit_id = ${unitId} AND id != ${propertyId}
    `;
    for (const r of sibRes.rows) {
      siblingIds.push(String(r.id));
    }
  }

  if (clearOverrides) {
    await sql`
      DELETE FROM property_calendar_days
      WHERE property_id = ${propertyId}
        AND calendar_date >= ${startDate}::date
        AND calendar_date <= ${endDate}::date
    `;

    // Si estaba bloqueado en el calendario compartido, liberar bloqueo también en versiones hermanas (sin borrar sus precios propios)
    for (const sibId of siblingIds) {
      await sql`
        UPDATE property_calendar_days
        SET status = 'available', updated_at = CURRENT_TIMESTAMP
        WHERE property_id = ${sibId}
          AND status IN ('blocked', 'hold')
          AND calendar_date >= ${startDate}::date
          AND calendar_date <= ${endDate}::date
      `;
    }
  } else {
    const cleanPrice = customPrice && Number(customPrice) > 0 ? Math.floor(Number(customPrice)) : null;
    const cleanMinStay = minStay && Number(minStay) > 0 ? Math.floor(Number(minStay)) : null;
    const cleanNote = note ? note.trim().slice(0, 120) : null;

    for (let i = 0; i < totalDays; i++) {
      const dateStr = addDaysToDateString(startDate, i);
      await sql`
        INSERT INTO property_calendar_days (property_id, calendar_date, status, custom_price, min_stay, note, updated_at)
        VALUES (${propertyId}, ${dateStr}::date, ${status}, ${cleanPrice}, ${cleanMinStay}, ${cleanNote}, CURRENT_TIMESTAMP)
        ON CONFLICT (property_id, calendar_date)
        DO UPDATE SET
          status = EXCLUDED.status,
          custom_price = EXCLUDED.custom_price,
          min_stay = EXCLUDED.min_stay,
          note = EXCLUDED.note,
          updated_at = CURRENT_TIMESTAMP
      `;

      // Propagar disponibilidad (bloqueo o desbloqueo) a las versiones hermanas sin tocar sus tarifas personalizadas
      for (const sibId of siblingIds) {
        if (status === 'blocked' || status === 'hold') {
          await sql`
            INSERT INTO property_calendar_days (property_id, calendar_date, status, note, updated_at)
            VALUES (${sibId}, ${dateStr}::date, ${status}, ${cleanNote || 'Bloqueado en calendario compartido'}, CURRENT_TIMESTAMP)
            ON CONFLICT (property_id, calendar_date)
            DO UPDATE SET
              status = EXCLUDED.status,
              note = COALESCE(property_calendar_days.note, EXCLUDED.note),
              updated_at = CURRENT_TIMESTAMP
          `;
        } else {
          await sql`
            UPDATE property_calendar_days
            SET status = 'available', updated_at = CURRENT_TIMESTAMP
            WHERE property_id = ${sibId}
              AND calendar_date = ${dateStr}::date
              AND status IN ('blocked', 'hold')
          `;
        }
      }
    }
  }

  await revalidatePropertyAndSiblings(propertyId, unitId);
  return { success: true };
}

export async function createPricingRule(
  propertyId: string,
  rule: {
    rule_type: PricingRuleType;
    name: string;
    start_date?: string | null;
    end_date?: string | null;
    adjustment_type: PricingAdjustmentType;
    adjustment_value: number;
    conditions?: PricingRuleConditions;
    priority?: number;
  }
) {
  await assertHostCanManageProperty(propertyId);
  await ensureDynamicPricingSchema();

  const name = rule.name?.trim();
  if (!name) {
    throw new Error('La regla debe tener un nombre descriptivo.');
  }

  const startDate = rule.start_date || null;
  const endDate = rule.end_date || null;
  const conditionsJson = JSON.stringify(rule.conditions || {});
  const priority = Number(rule.priority) || 10;

  await sql`
    INSERT INTO pricing_rules (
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
    )
    VALUES (
      ${propertyId},
      ${rule.rule_type},
      ${name},
      ${startDate},
      ${endDate},
      ${rule.adjustment_type},
      ${Number(rule.adjustment_value)},
      ${conditionsJson}::jsonb,
      ${priority},
      TRUE
    )
  `;

  revalidatePath('/host');
  revalidatePath(`/alojamientos/${propertyId}`);
  return { success: true };
}

export async function togglePricingRule(propertyId: string, ruleId: string, isActive: boolean) {
  await assertHostCanManageProperty(propertyId);
  await ensureDynamicPricingSchema();

  await sql`
    UPDATE pricing_rules
    SET is_active = ${isActive}
    WHERE id = ${ruleId} AND property_id = ${propertyId}
  `;

  revalidatePath('/host');
  revalidatePath(`/alojamientos/${propertyId}`);
  return { success: true };
}

export async function deletePricingRule(propertyId: string, ruleId: string) {
  await assertHostCanManageProperty(propertyId);
  await ensureDynamicPricingSchema();

  await sql`
    DELETE FROM pricing_rules
    WHERE id = ${ruleId} AND property_id = ${propertyId}
  `;

  revalidatePath('/host');
  revalidatePath(`/alojamientos/${propertyId}`);
  return { success: true };
}

// ==========================================
// SHARED CALENDAR & ICAL SYNC ACTIONS
// ==========================================

export async function enablePropertyIcalExport(propertyId: string) {
  await assertHostCanManageProperty(propertyId);
  const unit = await ensureInventoryUnitForProperty(propertyId);
  await revalidatePropertyAndSiblings(propertyId, unit.unitId);
  return { success: true, ...unit };
}

export async function regeneratePropertyIcalToken(propertyId: string) {
  await assertHostCanManageProperty(propertyId);
  const unit = await ensureInventoryUnitForProperty(propertyId);
  const newToken = generateIcalToken();

  await sql`
    UPDATE inventory_units
    SET ical_token = ${newToken}
    WHERE id = ${unit.unitId}
  `;

  await revalidatePropertyAndSiblings(propertyId, unit.unitId);
  return { success: true, icalToken: newToken };
}

export async function renameInventoryUnit(propertyId: string, newName: string) {
  await assertHostCanManageProperty(propertyId);
  const cleanName = (newName || '').trim().slice(0, 150);
  if (!cleanName) {
    throw new Error('El nombre del calendario compartido no puede estar vacío.');
  }

  const unit = await ensureInventoryUnitForProperty(propertyId);
  await sql`
    UPDATE inventory_units
    SET name = ${cleanName}
    WHERE id = ${unit.unitId}
  `;

  await revalidatePropertyAndSiblings(propertyId, unit.unitId);
  return { success: true, unitName: cleanName };
}

export async function addExternalCalendarFeed(
  propertyId: string,
  payload: {
    name: string;
    platform?: ExternalCalendarPlatform;
    icalUrl: string;
  }
) {
  await assertHostCanManageProperty(propertyId);

  const validation = validateExternalIcalUrl(payload.icalUrl);
  if (!validation.valid || !validation.normalizedUrl) {
    throw new Error(validation.error || 'URL iCal inválida.');
  }

  const unit = await ensureInventoryUnitForProperty(propertyId);
  const platform: ExternalCalendarPlatform =
    payload.platform && payload.platform !== 'other'
      ? payload.platform
      : validation.detectedPlatform || 'other';
  const cleanName =
    (payload.name || '').trim().slice(0, 110) ||
    (platform === 'airbnb'
      ? 'Airbnb'
      : platform === 'booking'
        ? 'Booking.com'
        : platform === 'vrbo'
          ? 'Vrbo'
          : platform === 'expedia'
            ? 'Expedia'
            : platform === 'google'
              ? 'Google Calendar'
              : 'Calendario Externo');

  const inserted = await sql`
    INSERT INTO external_calendars (inventory_unit_id, platform, name, ical_url)
    VALUES (${unit.unitId}, ${platform}, ${cleanName}, ${validation.normalizedUrl})
    RETURNING id
  `;

  const calendarId = String(inserted.rows[0].id);
  const syncResult = await syncExternalCalendarById(calendarId);

  await revalidatePropertyAndSiblings(propertyId, unit.unitId);
  return { success: true, syncResult };
}

export async function syncPropertyExternalCalendars(propertyId: string) {
  await assertHostCanManageProperty(propertyId);
  await ensureDynamicPricingSchema();

  const propRes = await sql`
    SELECT inventory_unit_id FROM properties WHERE id = ${propertyId} LIMIT 1
  `;
  const unitId = propRes.rows[0]?.inventory_unit_id
    ? String(propRes.rows[0].inventory_unit_id)
    : null;

  if (!unitId) {
    return { success: true, results: [] };
  }

  const results = await syncUnitExternalCalendars(unitId, { minIntervalSeconds: 0 });
  await revalidatePropertyAndSiblings(propertyId, unitId);
  return { success: true, results };
}

export async function deleteExternalCalendarFeed(
  propertyId: string,
  externalCalendarId: string
) {
  await assertHostCanManageProperty(propertyId);
  await ensureDynamicPricingSchema();

  const propRes = await sql`
    SELECT inventory_unit_id FROM properties WHERE id = ${propertyId} LIMIT 1
  `;
  const unitId = propRes.rows[0]?.inventory_unit_id
    ? String(propRes.rows[0].inventory_unit_id)
    : null;

  if (!unitId) {
    throw new Error('Este alojamiento no tiene un calendario compartido configurado.');
  }

  await sql`
    DELETE FROM external_calendars
    WHERE id = ${externalCalendarId}
      AND inventory_unit_id = ${unitId}
  `;

  await revalidatePropertyAndSiblings(propertyId, unitId);
  return { success: true };
}




