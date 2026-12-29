// Utilidades para validación, formato visual (+57 324 550 7630) y enlaces de WhatsApp

export interface PhoneCountryOption {
  code: string;
  iso: string;
  labelEs: string;
  labelEn: string;
  placeholder: string;
}

export const PHONE_COUNTRIES: PhoneCountryOption[] = [
  { code: '+57', iso: 'CO', labelEs: 'Colombia (+57)', labelEn: 'Colombia (+57)', placeholder: '324 550 7630' },
  { code: '+1', iso: 'US', labelEs: 'EE. UU. / Canadá (+1)', labelEn: 'USA / Canada (+1)', placeholder: '305 555 0199' },
  { code: '+34', iso: 'ES', labelEs: 'España (+34)', labelEn: 'Spain (+34)', placeholder: '612 345 678' },
  { code: '+52', iso: 'MX', labelEs: 'México (+52)', labelEn: 'Mexico (+52)', placeholder: '55 1234 5678' },
  { code: '+507', iso: 'PA', labelEs: 'Panamá (+507)', labelEn: 'Panama (+507)', placeholder: '6123 4567' },
  { code: '+54', iso: 'AR', labelEs: 'Argentina (+54)', labelEn: 'Argentina (+54)', placeholder: '11 2345 6789' },
  { code: '+56', iso: 'CL', labelEs: 'Chile (+56)', labelEn: 'Chile (+56)', placeholder: '9 8765 4321' },
  { code: '+51', iso: 'PE', labelEs: 'Perú (+51)', labelEn: 'Peru (+51)', placeholder: '987 654 321' },
  { code: '+593', iso: 'EC', labelEs: 'Ecuador (+593)', labelEn: 'Ecuador (+593)', placeholder: '99 123 4567' },
  { code: '+55', iso: 'BR', labelEs: 'Brasil (+55)', labelEn: 'Brazil (+55)', placeholder: '11 98765 4321' },
  { code: '+44', iso: 'GB', labelEs: 'Reino Unido (+44)', labelEn: 'United Kingdom (+44)', placeholder: '7700 900077' },
  { code: '+33', iso: 'FR', labelEs: 'Francia (+33)', labelEn: 'France (+33)', placeholder: '6 12 34 56 78' },
  { code: '+49', iso: 'DE', labelEs: 'Alemania (+49)', labelEn: 'Germany (+49)', placeholder: '151 23456789' },
];

export const DEFAULT_PROMO_HOST_PHONE = '+573245507630';

/**
 * Normaliza un código de país y número local a formato E.164 (ej. "+573245507630").
 * Devuelve null si no cumple con la longitud válida internacional (7 a 15 dígitos totales).
 */
export function normalizePhoneInput(
  countryCode: string,
  rawLocalNumber: string
): string | null {
  const cleanCodeDigits = (countryCode || '+57').replace(/\D/g, '') || '57';
  const trimmedRaw = (rawLocalNumber || '').trim();
  if (!trimmedRaw) return null;

  let localDigits = trimmedRaw.replace(/\D/g, '');
  if (!localDigits) return null;

  // Si el usuario pegó el número completo incluyendo "+57..." en el campo local, evitar duplicar indicativo
  if (
    (trimmedRaw.startsWith('+') || localDigits.length > 10) &&
    localDigits.startsWith(cleanCodeDigits) &&
    localDigits.length - cleanCodeDigits.length >= 7
  ) {
    localDigits = localDigits.slice(cleanCodeDigits.length);
  }

  if (localDigits.length < 6) return null;

  const fullDigits = `${cleanCodeDigits}${localDigits}`;
  if (fullDigits.length < 8 || fullDigits.length > 15) {
    return null;
  }

  return `+${fullDigits}`;
}

/**
 * Separa un teléfono guardado en E.164 (ej. "+573245507630") en { countryCode, localNumber }.
 */
export function splitStoredPhone(
  storedPhone?: string | null,
  storedCountry?: string | null
): { countryCode: string; localNumber: string } {
  const fallbackCountry =
    storedCountry && PHONE_COUNTRIES.some((c) => c.code === storedCountry)
      ? storedCountry
      : '+57';

  if (!storedPhone || !storedPhone.trim()) {
    return { countryCode: fallbackCountry, localNumber: '' };
  }

  const digits = storedPhone.replace(/\D/g, '');
  if (!digits) {
    return { countryCode: fallbackCountry, localNumber: '' };
  }

  // Buscar coincidencia con el indicativo más específico primero (ej. +593 / +507 antes que +5...)
  const sortedCountries = [...PHONE_COUNTRIES].sort(
    (a, b) => b.code.length - a.code.length
  );

  if (
    storedCountry &&
    PHONE_COUNTRIES.some((c) => c.code === storedCountry)
  ) {
    const cDigits = storedCountry.replace(/\D/g, '');
    if (digits.startsWith(cDigits) && digits.length > cDigits.length) {
      return {
        countryCode: storedCountry,
        localNumber: digits.slice(cDigits.length),
      };
    }
  }

  for (const c of sortedCountries) {
    const cDigits = c.code.replace(/\D/g, '');
    if (digits.startsWith(cDigits) && digits.length > cDigits.length) {
      return {
        countryCode: c.code,
        localNumber: digits.slice(cDigits.length),
      };
    }
  }

  return { countryCode: fallbackCountry, localNumber: digits };
}

function groupLocalDigits(localDigits: string): string {
  if (localDigits.length === 10) {
    // Formato estándar 3-3-4: 324 550 7630
    return `${localDigits.slice(0, 3)} ${localDigits.slice(3, 6)} ${localDigits.slice(6)}`;
  }
  if (localDigits.length === 9) {
    // Formato 3-3-3: 612 345 678
    return `${localDigits.slice(0, 3)} ${localDigits.slice(3, 6)} ${localDigits.slice(6)}`;
  }
  if (localDigits.length === 8) {
    // Formato 4-4: 6123 4567
    return `${localDigits.slice(0, 4)} ${localDigits.slice(4)}`;
  }
  return localDigits.replace(/(\d{3})(?=\d)/g, '$1 ').trim();
}

/**
 * Formatea un teléfono para lectura limpia: "+573245507630" -> "+57 324 550 7630"
 */
export function formatPhoneDisplay(
  phone?: string | null,
  preferredCountry?: string | null
): string {
  if (!phone || !phone.trim()) return '';
  const { countryCode, localNumber } = splitStoredPhone(phone, preferredCountry);
  if (!localNumber) return '';
  return `${countryCode} ${groupLocalDigits(localNumber)}`;
}

/**
 * Construye enlace directo oficial de WhatsApp (https://wa.me/573245507630?text=...)
 */
export function buildWhatsAppUrl(phone: string, text?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  const base = `https://wa.me/${digits}`;
  if (!text || !text.trim()) return base;
  return `${base}?text=${encodeURIComponent(text.trim())}`;
}

/**
 * Verifica si un nombre corresponde al anfitrión fundador Geovanny Gómez (sin importar tildes).
 */
export function isFounderPromoHostName(name?: string | null): boolean {
  if (!name) return false;
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  return normalized.includes('geovanny gomez');
}
