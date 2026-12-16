import crypto from 'node:crypto';
import { sql } from '@vercel/postgres';
import { ExternalCalendarPlatform } from './definitions';
import { addDaysToDateString } from './utils';
import { ensureDynamicPricingSchema } from './pricing-schema';

export interface ParsedIcalEvent {
  uid: string;
  summary: string;
  startDate: string; // YYYY-MM-DD (inclusivo)
  endDate: string;   // YYYY-MM-DD (exclusivo, convención check-out / RFC 5545)
}

export interface IcalSyncResult {
  calendarId: string;
  name: string;
  platform: string;
  ok: boolean;
  eventsCount: number;
  error?: string;
}

const MAX_ICS_BYTES = 2 * 1024 * 1024; // 2 MB máximo por feed externo
const FETCH_TIMEOUT_MS = 8000;

export function generateIcalToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

export function detectIcalPlatform(hostname: string): ExternalCalendarPlatform {
  const host = hostname.toLowerCase();
  if (host.includes('airbnb')) return 'airbnb';
  if (host.includes('booking.com')) return 'booking';
  if (host.includes('vrbo') || host.includes('homeaway')) return 'vrbo';
  if (host.includes('expedia')) return 'expedia';
  if (host.includes('google.com') || host.includes('googleusercontent.com')) return 'google';
  return 'other';
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().trim();
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.includes(':') // Bloquear literales IPv6 directos ([::1], [fe80::...], etc.)
  ) {
    return true;
  }

  // Verificar si es dirección IPv4 literal y bloquear rangos privados/reservados
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const octets = ipv4Match.slice(1).map(Number);
    if (octets.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
  }

  return false;
}

/**
 * Valida una URL externa de iCal protegiendo contra SSRF y esquemas inseguros.
 */
export function validateExternalIcalUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl?: string;
  detectedPlatform?: ExternalCalendarPlatform;
  error?: string;
} {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Debes ingresar el enlace iCal (.ics).' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'El enlace ingresado no es una URL válida.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'Por seguridad, solo se permiten enlaces HTTPS (https://).' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: 'La URL no debe contener credenciales embebidas.' };
  }

  if (isPrivateOrBlockedHost(parsed.hostname)) {
    return { valid: false, error: 'El dominio o dirección IP no está permitido.' };
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    detectedPlatform: detectIcalPlatform(parsed.hostname),
  };
}

function parseIcalDateValue(rawValue: string): string | null {
  const clean = rawValue.trim();
  // Soporta YYYYMMDD, YYYYMMDDTHHMMSS, YYYYMMDDTHHMMSSZ
  const match = clean.match(/^(\d{4})(\d{2})(\d{2})/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return `${match[1]}-${match[2]}-${match[3]}`;
}

function unescapeIcalText(value: string): string {
  return value
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

/**
 * Parsea un documento RFC 5545 (.ics) y extrae rangos de fechas ocupadas.
 * Compatible con Airbnb, Booking.com, Vrbo, Expedia, TripAdvisor y Google Calendar.
 */
export function parseIcalEvents(icsText: string): ParsedIcalEvent[] {
  if (!icsText || !icsText.includes('BEGIN:VCALENDAR')) {
    throw new Error('El archivo descargado no es un calendario iCal (.ics) válido.');
  }

  // Normalizar saltos de línea y desplegar líneas continuadas (RFC 5545 line unfolding)
  const unfolded = icsText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n[ \t]/g, '');

  const lines = unfolded.split('\n');
  const events: ParsedIcalEvent[] = [];

  let inEvent = false;
  let uid = '';
  let summary = '';
  let status = '';
  let dtStart: string | null = null;
  let dtEnd: string | null = null;
  let fallbackIndex = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      uid = '';
      summary = '';
      status = '';
      dtStart = null;
      dtEnd = null;
      continue;
    }

    if (line === 'END:VEVENT') {
      if (inEvent && dtStart && status.toUpperCase() !== 'CANCELLED') {
        const finalEnd =
          dtEnd && dtEnd > dtStart ? dtEnd : addDaysToDateString(dtStart, 1);
        fallbackIndex += 1;
        events.push({
          uid: (uid || `ext-${dtStart}-${finalEnd}-${fallbackIndex}`).slice(0, 250),
          summary: (unescapeIcalText(summary) || 'Reservado (externo)').slice(0, 250),
          startDate: dtStart,
          endDate: finalEnd,
        });
      }
      inEvent = false;
      continue;
    }

    if (!inEvent) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const propHeader = line.slice(0, colonIdx).toUpperCase();
    const propName = propHeader.split(';')[0];
    const propValue = line.slice(colonIdx + 1);

    if (propName === 'UID') {
      uid = propValue.trim();
    } else if (propName === 'SUMMARY') {
      summary = propValue.trim();
    } else if (propName === 'STATUS') {
      status = propValue.trim();
    } else if (propName === 'DTSTART') {
      dtStart = parseIcalDateValue(propValue);
    } else if (propName === 'DTEND') {
      dtEnd = parseIcalDateValue(propValue);
    }
  }

  return events;
}

function escapeIcalText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function toIcalDateDigits(isoDate: string): string {
  return isoDate.replace(/-/g, '').slice(0, 8);
}

function formatUtcTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * Agrupa fechas bloqueadas consecutivas en rangos [startDate, endDate_exclusivo]
 * para generar un archivo .ics compacto y estándar.
 */
export function mergeContiguousDatesToRanges(
  sortedUniqueDates: string[]
): Array<{ startDate: string; endDate: string }> {
  if (sortedUniqueDates.length === 0) return [];
  const sorted = Array.from(new Set(sortedUniqueDates)).sort();
  const ranges: Array<{ startDate: string; endDate: string }> = [];

  let rangeStart = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    if (curr === addDaysToDateString(prev, 1)) {
      prev = curr;
    } else {
      ranges.push({ startDate: rangeStart, endDate: addDaysToDateString(prev, 1) });
      rangeStart = curr;
      prev = curr;
    }
  }
  ranges.push({ startDate: rangeStart, endDate: addDaysToDateString(prev, 1) });
  return ranges;
}

/**
 * Genera un feed RFC 5545 (.ics) listo para importar en Airbnb, Booking.com, Vrbo, etc.
 * IMPORTANTE: Solo exporta reservas propias de EcoBooking y bloqueos manuales del anfitrión
 * (nunca eventos importados de terceros) para prevenir bucles infinitos entre plataformas.
 */
export function generateIcalFeed(params: {
  unitId: string;
  unitName: string;
  bookings: Array<{ id: string; startDate: string; endDate: string }>;
  manualBlockedDates: string[];
}): string {
  const nowStamp = formatUtcTimestamp(new Date());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'PRODID:-//EcoBooking//Shared Inventory Calendar 1.0//ES',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcalText(`EcoBooking - ${params.unitName}`)}`,
    'X-WR-TIMEZONE:America/Bogota',
  ];

  for (const booking of params.bookings) {
    if (!booking.startDate || !booking.endDate || booking.endDate <= booking.startDate) continue;
    lines.push(
      'BEGIN:VEVENT',
      `UID:booking-${booking.id}@ecobooking.app`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${toIcalDateDigits(booking.startDate)}`,
      `DTEND;VALUE=DATE:${toIcalDateDigits(booking.endDate)}`,
      'STATUS:CONFIRMED',
      'SUMMARY:EcoBooking - Reservado',
      'END:VEVENT'
    );
  }

  const blockRanges = mergeContiguousDatesToRanges(params.manualBlockedDates);
  for (const block of blockRanges) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:block-${params.unitId}-${block.startDate}-${block.endDate}@ecobooking.app`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${toIcalDateDigits(block.startDate)}`,
      `DTEND;VALUE=DATE:${toIcalDateDigits(block.endDate)}`,
      'STATUS:CONFIRMED',
      'SUMMARY:EcoBooking - No disponible',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR', '');
  return lines.join('\r\n');
}

async function fetchIcalTextSafely(url: string): Promise<string> {
  const check = validateExternalIcalUrl(url);
  if (!check.valid || !check.normalizedUrl) {
    throw new Error(check.error || 'URL iCal inválida.');
  }

  const response = await fetch(check.normalizedUrl, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      'User-Agent': 'EcoBooking-CalendarSync/1.0 (+https://alquiler-vacacional.vercel.app)',
      Accept: 'text/calendar, text/plain, */*',
    },
  });

  if (response.url) {
    const finalCheck = validateExternalIcalUrl(response.url);
    if (!finalCheck.valid) {
      throw new Error('La redirección apunta a un destino no permitido.');
    }
  }

  if (!response.ok) {
    throw new Error(`El calendario remoto respondió con código HTTP ${response.status}.`);
  }

  const contentLengthHeader = response.headers.get('content-length');
  if (contentLengthHeader && Number(contentLengthHeader) > MAX_ICS_BYTES) {
    throw new Error('El archivo iCal supera el límite máximo permitido de 2 MB.');
  }

  const text = await response.text();
  if (Buffer.byteLength(text, 'utf8') > MAX_ICS_BYTES) {
    throw new Error('El archivo iCal supera el límite máximo permitido de 2 MB.');
  }

  return text;
}

/**
 * Sincroniza un calendario externo específico desde su URL .ics y actualiza external_calendar_events.
 */
export async function syncExternalCalendarById(calendarId: string): Promise<IcalSyncResult> {
  await ensureDynamicPricingSchema();

  const calRes = await sql`
    SELECT id, inventory_unit_id, platform, name, ical_url
    FROM external_calendars
    WHERE id = ${calendarId}
    LIMIT 1
  `;

  if (calRes.rows.length === 0) {
    throw new Error('Calendario externo no encontrado.');
  }

  const cal = calRes.rows[0];
  const unitId = String(cal.inventory_unit_id);
  const name = String(cal.name || 'Externo');
  const platform = String(cal.platform || 'other');
  const icalUrl = String(cal.ical_url);

  try {
    const icsText = await fetchIcalTextSafely(icalUrl);
    const parsedEvents = parseIcalEvents(icsText);

    // Conservar solo eventos recientes o futuros para mantener la tabla liviana y veloz
    const cutoffDate = addDaysToDateString(
      new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date()),
      -2
    );
    const activeEvents = parsedEvents.filter((ev) => ev.endDate >= cutoffDate);

    // Reemplazar los eventos importados de este calendario (libera automáticamente cancelaciones externas)
    await sql`
      DELETE FROM external_calendar_events
      WHERE external_calendar_id = ${calendarId}
    `;

    for (const ev of activeEvents) {
      await sql`
        INSERT INTO external_calendar_events (
          external_calendar_id,
          inventory_unit_id,
          uid,
          summary,
          start_date,
          end_date,
          synced_at
        )
        VALUES (
          ${calendarId},
          ${unitId},
          ${ev.uid},
          ${ev.summary},
          ${ev.startDate}::date,
          ${ev.endDate}::date,
          CURRENT_TIMESTAMP
        )
      `;
    }

    await sql`
      UPDATE external_calendars
      SET
        last_synced_at = CURRENT_TIMESTAMP,
        last_sync_status = 'ok',
        last_sync_error = NULL,
        events_count = ${activeEvents.length}
      WHERE id = ${calendarId}
    `;

    return {
      calendarId,
      name,
      platform,
      ok: true,
      eventsCount: activeEvents.length,
    };
  } catch (error: any) {
    const message = String(error?.message || 'Error desconocido al sincronizar iCal').slice(0, 300);
    await sql`
      UPDATE external_calendars
      SET
        last_synced_at = CURRENT_TIMESTAMP,
        last_sync_status = 'error',
        last_sync_error = ${message}
      WHERE id = ${calendarId}
    `;

    return {
      calendarId,
      name,
      platform,
      ok: false,
      eventsCount: 0,
      error: message,
    };
  }
}

/**
 * Sincroniza todos los calendarios externos vinculados a una unidad física.
 * Si se indica minIntervalSeconds, omite feeds sincronizados recientemente.
 */
export async function syncUnitExternalCalendars(
  inventoryUnitId: string,
  options?: { minIntervalSeconds?: number }
): Promise<IcalSyncResult[]> {
  await ensureDynamicPricingSchema();

  const minIntervalSeconds = options?.minIntervalSeconds ?? 0;
  const rowsRes = await sql`
    SELECT id, last_synced_at
    FROM external_calendars
    WHERE inventory_unit_id = ${inventoryUnitId}
    ORDER BY created_at ASC
  `;

  if (rowsRes.rows.length === 0) return [];

  const nowMs = Date.now();
  const results: IcalSyncResult[] = [];

  for (const row of rowsRes.rows) {
    if (minIntervalSeconds > 0 && row.last_synced_at) {
      const lastMs = new Date(row.last_synced_at).getTime();
      if (!Number.isNaN(lastMs) && nowMs - lastMs < minIntervalSeconds * 1000) {
        continue;
      }
    }
    const res = await syncExternalCalendarById(String(row.id));
    results.push(res);
  }

  return results;
}

/**
 * Sincroniza todos los calendarios externos activos de la plataforma (para Cron Job).
 */
export async function syncAllExternalCalendars(): Promise<{
  totalCalendars: number;
  synced: number;
  failed: number;
  totalEvents: number;
  results: IcalSyncResult[];
}> {
  await ensureDynamicPricingSchema();

  const rowsRes = await sql`
    SELECT id
    FROM external_calendars
    ORDER BY last_synced_at ASC NULLS FIRST
  `;

  const results: IcalSyncResult[] = [];
  for (const row of rowsRes.rows) {
    const res = await syncExternalCalendarById(String(row.id));
    results.push(res);
  }

  return {
    totalCalendars: results.length,
    synced: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    totalEvents: results.reduce((acc, r) => acc + r.eventsCount, 0),
    results,
  };
}
