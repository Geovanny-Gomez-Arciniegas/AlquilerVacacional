import {
  BookedDateRange,
  CalendarDayOverride,
  NightlyPriceTier,
  NightlyRateBreakdown,
  PriceQuote,
  PricingRule,
} from './definitions';
import { addDaysToDateString, getNightsBetween } from './utils';

export const DEFAULT_HOST_COMMISSION_RATE = 0.10; // 10% comisión al anfitrión (Host-Only Fee)

export interface PropertyPricingInput {
  basePrice: number;
  weekendPrice?: number | null;
  cleaningFee?: number | null;
  minPriceFloor?: number | null;
  maxPriceCeiling?: number | null;
  minNightsDefault?: number;
  platformFeeRate?: number; // Default 0.10 (10% comisión EcoBooking al anfitrión)
  ecoFeeRate?: number; // Deprecated: 0 para cobro limpio al huésped
  overrides?: CalendarDayOverride[];
  rules?: PricingRule[];
  bookedRanges?: BookedDateRange[];
}

export interface FlexibleSavingsHint {
  suggestedStartDate: string;
  suggestedEndDate: string;
  savingsAmount: number;
  suggestedTotal: number;
}

export const COLOMBIA_SEASON_PRESETS = [
  {
    id: 'puentes-fin-semana',
    name: 'Recargo Fin de Semana (+15%)',
    nameEn: 'Weekend Surcharge (+15%)',
    rule_type: 'WEEKEND' as const,
    adjustment_type: 'PERCENTAGE' as const,
    adjustment_value: 15,
    conditions: { daysOfWeek: [5, 6] },
    description: 'Sube automáticamente un 15% los viernes y sábados.',
    descriptionEn: 'Automatically raises rates by 15% on Fridays and Saturdays.',
  },
  {
    id: 'workcation-estadia-larga',
    name: 'Descuento Estadía Larga 4+ noches (-12%)',
    nameEn: 'Long-Stay Discount 4+ nights (-12%)',
    rule_type: 'LONG_STAY' as const,
    adjustment_type: 'PERCENTAGE' as const,
    adjustment_value: -12,
    conditions: { minNights: 4 },
    description: 'Ideal para teletrabajo y escapadas largas en Santa Marta.',
    descriptionEn: 'Ideal for remote work and extended stays in Santa Marta.',
  },
  {
    id: 'last-minute-5d',
    name: 'Oferta Último Minuto (-10%)',
    nameEn: 'Last-Minute Deal (-10%)',
    rule_type: 'LAST_MINUTE' as const,
    adjustment_type: 'PERCENTAGE' as const,
    adjustment_value: -10,
    conditions: { daysBeforeCheckIn: 4 },
    description: 'Llena noches libres cuando faltan 4 días o menos.',
    descriptionEn: 'Fills open nights when check-in is 4 days away or less.',
  },
  {
    id: 'temporada-alta-diciembre',
    name: 'Temporada Alta Fin de Año (+30%)',
    nameEn: 'Year-End Peak Season (+30%)',
    rule_type: 'SEASONAL' as const,
    adjustment_type: 'PERCENTAGE' as const,
    adjustment_value: 30,
    start_date: '2026-12-18',
    end_date: '2027-01-12',
    conditions: {},
    description: 'Navidad, Año Nuevo y puente de Reyes.',
    descriptionEn: 'Christmas, New Year, and January holiday peak.',
  },
  {
    id: 'semana-santa',
    name: 'Temporada Alta Semana Santa (+25%)',
    nameEn: 'Easter Peak Season (+25%)',
    rule_type: 'SEASONAL' as const,
    adjustment_type: 'PERCENTAGE' as const,
    adjustment_value: 25,
    start_date: '2027-03-20',
    end_date: '2027-03-29',
    conditions: {},
    description: 'Alta demanda en Semana Santa.',
    descriptionEn: 'High demand during Easter Week.',
  },
];

function getDayOfWeek(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function applyAdjustment(
  currentPrice: number,
  adjustmentType: PricingRule['adjustment_type'],
  adjustmentValue: number
): number {
  if (adjustmentType === 'OVERRIDE') {
    return adjustmentValue;
  }
  if (adjustmentType === 'FIXED_AMOUNT') {
    return currentPrice + adjustmentValue;
  }
  // PERCENTAGE (ej. +20 o -15)
  return currentPrice * (1 + adjustmentValue / 100);
}

function clampWithGuardrails(
  price: number,
  minFloor?: number | null,
  maxCeiling?: number | null
): number {
  let result = Math.max(1, Math.round(price));
  if (minFloor && minFloor > 0) {
    result = Math.max(Math.round(minFloor), result);
  }
  if (maxCeiling && maxCeiling > 0 && (!minFloor || maxCeiling >= minFloor)) {
    result = Math.min(Math.round(maxCeiling), result);
  }
  return result;
}

function classifyPriceTier(price: number, basePrice: number): NightlyPriceTier {
  if (basePrice <= 0) return 'standard';
  if (price <= basePrice * 0.95) return 'eco_savings';
  if (price >= basePrice * 1.08) return 'high_demand';
  return 'standard';
}

function isDateBooked(dateStr: string, bookedRanges: BookedDateRange[]): boolean {
  for (const range of bookedRanges) {
    if (dateStr >= range.start_date && dateStr < range.end_date) {
      return true;
    }
  }
  return false;
}

/**
 * Resuelve la tarifa y disponibilidad para una fecha individual (YYYY-MM-DD).
 * Es pura y stateless: perfecta para el calendario mensual y el motor de cotización.
 */
export function resolveNightlyRate(
  dateStr: string,
  todayStr: string,
  config: PropertyPricingInput
): NightlyRateBreakdown {
  const basePrice = Math.max(1, Math.round(Number(config.basePrice) || 1));
  const overrides = config.overrides || [];
  const activeRules = (config.rules || [])
    .filter((r) => r.is_active)
    .sort((a, b) => (b.priority || 0) - (a.priority || 0));
  const bookedRanges = config.bookedRanges || [];

  const override = overrides.find((o) => o.calendar_date === dateStr);
  const minStay = Math.max(1, override?.min_stay || config.minNightsDefault || 1);

  // 1. Disponibilidad
  let isAvailable = true;
  let unavailableReason: NightlyRateBreakdown['unavailableReason'];

  if (dateStr < todayStr) {
    isAvailable = false;
    unavailableReason = 'past';
  } else if (isDateBooked(dateStr, bookedRanges)) {
    isAvailable = false;
    unavailableReason = 'booked';
  } else if (override?.status === 'blocked') {
    isAvailable = false;
    unavailableReason = 'blocked';
  } else if (override?.status === 'hold') {
    isAvailable = false;
    unavailableReason = 'hold';
  }

  // 2. Cascada determinista de precios por noche
  let resolvedPrice = basePrice;
  let appliedRuleLabel = 'Tarifa estándar';

  if (override?.custom_price && Number(override.custom_price) > 0) {
    resolvedPrice = Number(override.custom_price);
    appliedRuleLabel = override.note?.trim() || 'Tarifa personalizada';
  } else {
    // Buscar regla SEASONAL aplicable
    const seasonalRule = activeRules.find(
      (r) =>
        r.rule_type === 'SEASONAL' &&
        (!r.start_date || dateStr >= r.start_date) &&
        (!r.end_date || dateStr <= r.end_date)
    );

    if (seasonalRule) {
      resolvedPrice = applyAdjustment(
        basePrice,
        seasonalRule.adjustment_type,
        Number(seasonalRule.adjustment_value)
      );
      appliedRuleLabel = seasonalRule.name || 'Temporada especial';
    } else {
      const dow = getDayOfWeek(dateStr); // 5 = Viernes, 6 = Sábado
      const weekendRule = activeRules.find((r) => {
        if (r.rule_type !== 'WEEKEND') return false;
        const targetDays =
          Array.isArray(r.conditions?.daysOfWeek) && r.conditions.daysOfWeek.length > 0
            ? r.conditions.daysOfWeek
            : [5, 6];
        return targetDays.includes(dow);
      });

      if (weekendRule) {
        resolvedPrice = applyAdjustment(
          basePrice,
          weekendRule.adjustment_type,
          Number(weekendRule.adjustment_value)
        );
        appliedRuleLabel = weekendRule.name || 'Tarifa fin de semana';
      } else if ((dow === 5 || dow === 6) && config.weekendPrice && Number(config.weekendPrice) > 0) {
        resolvedPrice = Number(config.weekendPrice);
        appliedRuleLabel = 'Tarifa fin de semana';
      }
    }
  }

  const guardedPrice = clampWithGuardrails(
    resolvedPrice,
    config.minPriceFloor,
    config.maxPriceCeiling
  );

  return {
    date: dateStr,
    basePrice,
    preDiscountPrice: guardedPrice,
    finalPrice: guardedPrice,
    minStay,
    tier: classifyPriceTier(guardedPrice, basePrice),
    appliedRuleLabel,
    isAvailable,
    unavailableReason,
  };
}

/**
 * Genera el mapa de días de un mes específico (month 0-11) para el Calendario Eco-Inteligente.
 */
export function buildMonthCalendarDays(
  year: number,
  monthZeroIndexed: number,
  todayStr: string,
  config: PropertyPricingInput
): NightlyRateBreakdown[] {
  const daysInMonth = new Date(year, monthZeroIndexed + 1, 0).getDate();
  const result: NightlyRateBreakdown[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const m = String(monthZeroIndexed + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    const dateStr = `${year}-${m}-${d}`;
    result.push(resolveNightlyRate(dateStr, todayStr, config));
  }

  return result;
}

/**
 * Calcula la cotización completa para un rango [startDate, endDate).
 * Aplica descuentos por estadía (LONG_STAY), anticipación (EARLY_BIRD) o último minuto (LAST_MINUTE)
 * respetando siempre min_price_floor y max_price_ceiling.
 */
export function calculateStayQuote(
  startDate: string,
  endDate: string,
  todayStr: string,
  config: PropertyPricingInput
): PriceQuote {
  const cleaningFee = Math.max(0, Math.round(Number(config.cleaningFee) || 0));
  const platformFeeRate = config.platformFeeRate ?? DEFAULT_HOST_COMMISSION_RATE;
  const ecoFeeRate = 0;
  const nights = getNightsBetween(startDate, endDate);

  if (!startDate || !endDate || nights <= 0) {
    return {
      nights: 0,
      nightlyBreakdown: [],
      baseSubtotal: 0,
      subtotal: 0,
      discountTotal: 0,
      discountLabels: [],
      cleaningFee,
      platformFeeRate,
      platformFee: 0,
      hostPayout: 0,
      ecoFee: 0,
      ecoFeeRate,
      totalPrice: 0,
      averageNightlyPrice: 0,
      requiredMinStay: Math.max(1, config.minNightsDefault || 1),
      isAvailable: false,
      unavailableDates: [],
      validationError: 'Selecciona fechas válidas de llegada y salida.',
    };
  }

  // Resolver cada noche individual del rango [startDate, endDate)
  const rawNights: NightlyRateBreakdown[] = [];
  for (let i = 0; i < nights; i++) {
    const d = addDaysToDateString(startDate, i);
    rawNights.push(resolveNightlyRate(d, todayStr, config));
  }

  const unavailableDates = rawNights.filter((n) => !n.isAvailable).map((n) => n.date);
  const requiredMinStay = rawNights[0]?.minStay || Math.max(1, config.minNightsDefault || 1);

  // Evaluar reglas a nivel de reserva (LONG_STAY, LAST_MINUTE, EARLY_BIRD)
  const daysUntilCheckIn = Math.max(0, getNightsBetween(todayStr, startDate));
  const activeRules = (config.rules || [])
    .filter((r) => r.is_active)
    .sort((a, b) => (b.priority || 0) - (a.priority || 0));

  const applicableStayRules: PricingRule[] = [];

  // Mejor regla LONG_STAY aplicable
  const longStayCandidates = activeRules.filter(
    (r) =>
      r.rule_type === 'LONG_STAY' &&
      nights >= Number(r.conditions?.minNights || 3)
  );
  if (longStayCandidates.length > 0) {
    // Escoger la de mayor requisito de noches (más específica)
    longStayCandidates.sort(
      (a, b) => Number(b.conditions?.minNights || 0) - Number(a.conditions?.minNights || 0)
    );
    applicableStayRules.push(longStayCandidates[0]);
  }

  // Regla LAST_MINUTE aplicable
  const lastMinuteRule = activeRules.find(
    (r) =>
      r.rule_type === 'LAST_MINUTE' &&
      daysUntilCheckIn <= Number(r.conditions?.daysBeforeCheckIn ?? 5)
  );
  if (lastMinuteRule) {
    applicableStayRules.push(lastMinuteRule);
  }

  // Regla EARLY_BIRD aplicable
  const earlyBirdRule = activeRules.find(
    (r) =>
      r.rule_type === 'EARLY_BIRD' &&
      daysUntilCheckIn >= Number(r.conditions?.minDaysBeforeCheckIn ?? 30)
  );
  if (earlyBirdRule) {
    applicableStayRules.push(earlyBirdRule);
  }

  const discountLabels: string[] = [];
  let appliedPromoRule: PricingRule | null = null;

  // Para evitar que múltiples descuentos se acumulen y rompan márgenes, aplicamos
  // la regla promocional más beneficiosa para el huésped (siempre respetando el piso mínimo)
  if (applicableStayRules.length > 0) {
    let bestProjectedSubtotal = Infinity;
    for (const rule of applicableStayRules) {
      const projected = rawNights.reduce((acc, n) => {
        const adj = applyAdjustment(
          n.preDiscountPrice,
          rule.adjustment_type,
          Number(rule.adjustment_value)
        );
        return acc + clampWithGuardrails(adj, config.minPriceFloor, config.maxPriceCeiling);
      }, 0);

      if (projected < bestProjectedSubtotal) {
        bestProjectedSubtotal = projected;
        appliedPromoRule = rule;
      }
    }
  }

  const nightlyBreakdown: NightlyRateBreakdown[] = rawNights.map((n) => {
    if (!appliedPromoRule) return n;
    const adjusted = applyAdjustment(
      n.preDiscountPrice,
      appliedPromoRule.adjustment_type,
      Number(appliedPromoRule.adjustment_value)
    );
    const finalPrice = clampWithGuardrails(
      adjusted,
      config.minPriceFloor,
      config.maxPriceCeiling
    );
    return {
      ...n,
      finalPrice,
      tier: classifyPriceTier(finalPrice, n.basePrice),
      appliedRuleLabel:
        finalPrice !== n.preDiscountPrice
          ? `${n.appliedRuleLabel} · ${appliedPromoRule.name}`
          : n.appliedRuleLabel,
    };
  });

  const baseSubtotal = nightlyBreakdown.reduce((sum, n) => sum + n.preDiscountPrice, 0);
  const subtotal = nightlyBreakdown.reduce((sum, n) => sum + n.finalPrice, 0);
  const discountTotal = Math.max(0, baseSubtotal - subtotal);

  if (discountTotal > 0 && appliedPromoRule) {
    discountLabels.push(appliedPromoRule.name);
  }

  const ecoFee = 0;
  const totalPrice = subtotal + cleaningFee;
  const platformFee = Math.round(totalPrice * platformFeeRate);
  const hostPayout = Math.max(0, totalPrice - platformFee);
  const averageNightlyPrice = Math.round(subtotal / nights);

  let validationError: string | undefined;
  if (startDate < todayStr) {
    validationError = 'La fecha de llegada no puede ser anterior al día de hoy.';
  } else if (unavailableDates.length > 0) {
    validationError = 'Algunas fechas seleccionadas ya están reservadas o bloqueadas.';
  } else if (nights < requiredMinStay) {
    validationError = `Estas fechas requieren una estadía mínima de ${requiredMinStay} ${
      requiredMinStay === 1 ? 'noche' : 'noches'
    }.`;
  }

  return {
    nights,
    nightlyBreakdown,
    baseSubtotal,
    subtotal,
    discountTotal,
    discountLabels,
    cleaningFee,
    platformFeeRate,
    platformFee,
    hostPayout,
    ecoFee,
    ecoFeeRate,
    totalPrice,
    averageNightlyPrice,
    requiredMinStay,
    isAvailable: unavailableDates.length === 0 && !validationError,
    unavailableDates,
    validationError,
  };
}

/**
 * Sugeridor de fechas flexibles (Marketing / CRO): busca una ventana cercana
 * con la misma cantidad de noches que permita ahorrar al menos 8%.
 */
export function findFlexibleSavingsHint(
  currentStart: string,
  nights: number,
  currentSubtotal: number,
  todayStr: string,
  config: PropertyPricingInput
): FlexibleSavingsHint | null {
  if (!currentStart || nights <= 0 || currentSubtotal <= 0) return null;

  let bestHint: FlexibleSavingsHint | null = null;
  const searchOffsets = [-3, -2, -1, 1, 2, 3, 4, 5, 6, 7];

  for (const offset of searchOffsets) {
    const candidateStart = addDaysToDateString(currentStart, offset);
    if (!candidateStart || candidateStart < todayStr) continue;
    const candidateEnd = addDaysToDateString(candidateStart, nights);
    const quote = calculateStayQuote(candidateStart, candidateEnd, todayStr, config);

    if (!quote.isAvailable) continue;
    const savings = currentSubtotal - quote.subtotal;
    if (savings >= currentSubtotal * 0.08) {
      if (!bestHint || savings > bestHint.savingsAmount) {
        bestHint = {
          suggestedStartDate: candidateStart,
          suggestedEndDate: candidateEnd,
          savingsAmount: savings,
          suggestedTotal: quote.totalPrice,
        };
      }
    }
  }

  return bestHint;
}
