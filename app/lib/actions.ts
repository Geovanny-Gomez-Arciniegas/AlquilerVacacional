'use server';

import { sql } from '@vercel/postgres';
import { revalidatePath } from 'next/cache';
import bcrypt from 'bcryptjs';
import { signIn, signOut, auth } from '@/auth';
import { fetchPropertyPricingBundle } from './data';
import { calculateStayQuote } from './pricing-engine';
import { ensureDynamicPricingSchema } from './pricing-schema';
import { addDaysToDateString, getNightsBetween } from './utils';
import {
  CalendarDayStatus,
  PricingAdjustmentType,
  PricingRuleConditions,
  PricingRuleType,
} from './definitions';


const DEFAULT_IMAGES: Record<string, string> = {
  'Cabañas': 'https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?auto=format&fit=crop&w=800&q=80',
  'Casas': 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
  'Apartamentos': 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
  'Fincas': 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80',
  'Habitaciones': 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80',
};

export async function createProperty(formData: FormData, hostId: string) {
  const title = formData.get('title') as string;
  const description = formData.get('description') as string;
  const category = formData.get('category') as string;
  const location = formData.get('location') as string;
  const price = Math.max(1, Math.floor(Number(formData.get('price')) || 1));
  const capacity = Math.max(1, Math.floor(Number(formData.get('capacity')) || 1));
  const bedrooms = Math.max(1, Math.floor(Number(formData.get('bedrooms')) || 1));
  const bathrooms = Math.max(1, Math.floor(Number(formData.get('bathrooms')) || 1));
  const amenities = formData.getAll('amenities') as string[];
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
    const insertedProperty = await sql`
      INSERT INTO properties (host_id, title, description, city, country, address, latitude, longitude, category, price_per_night, max_guests, bedrooms, bathrooms, amenities, rating)
      VALUES (${hostId}, ${title}, ${description}, ${city}, ${country}, ${address}, ${latitude}, ${longitude}, ${category}, ${price}, ${capacity}, ${bedrooms}, ${bathrooms}, ${`{${amenities.join(',')}}`}, 5.0)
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

    revalidatePath('/host');
    revalidatePath('/');
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to create property.');
  }
}

export async function updateProperty(id: string, formData: FormData) {
  const title = formData.get('title') as string;
  const description = formData.get('description') as string;
  const category = formData.get('category') as string;
  const location = formData.get('location') as string;
  const price = Math.max(1, Math.floor(Number(formData.get('price')) || 1));
  const capacity = Math.max(1, Math.floor(Number(formData.get('capacity')) || 1));
  const bedrooms = Math.max(1, Math.floor(Number(formData.get('bedrooms')) || 1));
  const bathrooms = Math.max(1, Math.floor(Number(formData.get('bathrooms')) || 1));
  const amenities = formData.getAll('amenities') as string[];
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
    await sql`
      UPDATE properties
      SET 
        title = ${title},
        description = ${description},
        city = ${city},
        country = ${country},
        address = ${address},
        latitude = ${latitude},
        longitude = ${longitude},
        category = ${category},
        price_per_night = ${price},
        max_guests = ${capacity},
        bedrooms = ${bedrooms},
        bathrooms = ${bathrooms},
        amenities = ${`{${amenities.join(',')}}`}
      WHERE id = ${id}
    `;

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

    revalidatePath('/host');
    revalidatePath('/admin');
    revalidatePath('/');
    revalidatePath(`/alojamientos/${id}`);
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to update property.');
  }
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

  // Recalcular tarifa dinámica de forma autoritativa en servidor (nunca confiar solo en el cliente)
  const pricingBundle = await fetchPropertyPricingBundle(propertyId);
  if (!pricingBundle) {
    throw new Error('El alojamiento seleccionado no existe.');
  }

  const quote = calculateStayQuote(startDate, endDate, bogotaToday, {
    basePrice: pricingBundle.basePrice,
    weekendPrice: pricingBundle.weekendPrice,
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
      INSERT INTO bookings (property_id, guest_id, start_date, end_date, total_price, status)
      VALUES (${propertyId}, ${guestId}, ${startDate}, ${endDate}, ${authoritativeTotalPrice}, 'confirmed')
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

    revalidatePath('/host');
    revalidatePath('/mis-reservas');
    revalidatePath(`/alojamientos/${propertyId}`);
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
    await sql`
      UPDATE bookings
      SET status = 'cancelled'
      WHERE id = ${bookingId}
    `;

    revalidatePath('/host');
    revalidatePath('/mis-reservas');
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to cancel booking.');
  }
}

export async function createReview(formData: FormData) {
  const propertyId = formData.get('propertyId') as string;
  const rating = Number(formData.get('rating'));
  const comment = formData.get('comment') as string;
  let guestId = formData.get('guestId') as string;

  if (!guestId) {
    const guestUser = await sql`SELECT id FROM users WHERE role = 'guest' LIMIT 1`;
    guestId = guestUser.rows.length > 0 ? guestUser.rows[0].id : 'e8b995cd-4567-4dc2-bccd-671e3db4a451';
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
    revalidatePath('/');
  } catch (error) {
    console.error('Database Error:', error);
    throw new Error('Failed to create review.');
  }
}

export async function registerUser(formData: FormData) {
  const rawName = (formData.get('name') as string) || '';
  const rawEmail = (formData.get('email') as string) || '';
  const password = (formData.get('password') as string) || '';
  const rawRole = (formData.get('role') as string) || 'guest';

  const name = rawName.trim();
  const email = rawEmail.trim().toLowerCase();
  const role = rawRole === 'host' ? 'host' : 'guest';

  if (!name || !email || !password) {
    return { error: 'Por favor completa todos los campos obligatorios.' };
  }

  if (password.length < 6) {
    return { error: 'La contraseña debe tener al menos 6 caracteres.' };
  }

  try {
    const existingUser = await sql`
      SELECT id FROM users WHERE LOWER(email) = ${email} LIMIT 1
    `;
    if (existingUser.rows.length > 0) {
      return { error: 'Este correo electrónico ya está registrado. Intenta iniciar sesión.' };
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const inserted = await sql`
      INSERT INTO users (name, email, password, role)
      VALUES (${name}, ${email}, ${hashedPassword}, ${role})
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

  if (clearOverrides) {
    await sql`
      DELETE FROM property_calendar_days
      WHERE property_id = ${propertyId}
        AND calendar_date >= ${startDate}::date
        AND calendar_date <= ${endDate}::date
    `;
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
    }
  }

  revalidatePath('/host');
  revalidatePath(`/alojamientos/${propertyId}`);
  revalidatePath('/');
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




