'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createBooking } from '@/app/lib/actions';
import type { PropertyPricingBundle } from '@/app/lib/data';
import {
  calculateStayQuote,
  findFlexibleSavingsHint,
  PropertyPricingInput,
} from '@/app/lib/pricing-engine';
import {
  formatDateSpanish,
  getLocalTodayDateString,
  addDaysToDateString,
} from '@/app/lib/utils';
import EcoCalendar from '@/app/ui/eco-calendar';
import {
  CheckCircleIcon,
  CalendarDaysIcon,
  ChevronDownIcon,
  SparklesIcon,
  TagIcon,
} from '@heroicons/react/24/outline';
import { useCurrency } from '@/app/ui/currency-context';

interface BookingWidgetProps {
  propertyId: string;
  pricePerNight: number;
  maxGuests: number;
  isLoggedIn?: boolean;
  pricingBundle?: PropertyPricingBundle | null;
}

export default function BookingWidget({
  propertyId,
  pricePerNight,
  maxGuests,
  isLoggedIn = false,
  pricingBundle,
}: BookingWidgetProps) {
  const router = useRouter();

  const todayStr = getLocalTodayDateString();
  const defaultStart = addDaysToDateString(todayStr, 1);
  const defaultEnd = addDaysToDateString(defaultStart, 3);

  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [guests, setGuests] = useState(1);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showNightBreakdown, setShowNightBreakdown] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [confirmedTotal, setConfirmedTotal] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const { locale, currency, formatPrice, formatReference } = useCurrency();
  const isEn = locale === 'en';

  const pricingConfig: PropertyPricingInput = useMemo(
    () => ({
      basePrice: pricingBundle?.basePrice ?? pricePerNight,
      weekendPrice: pricingBundle?.weekendPrice ?? null,
      cleaningFee: pricingBundle?.cleaningFee ?? 0,
      minPriceFloor: pricingBundle?.minPriceFloor ?? null,
      maxPriceCeiling: pricingBundle?.maxPriceCeiling ?? null,
      minNightsDefault: pricingBundle?.minNightsDefault ?? 1,
      overrides: pricingBundle?.overrides ?? [],
      rules: pricingBundle?.rules ?? [],
      bookedRanges: pricingBundle?.bookedRanges ?? [],
    }),
    [pricingBundle, pricePerNight]
  );

  const quote = useMemo(
    () => calculateStayQuote(startDate, endDate, todayStr, pricingConfig),
    [startDate, endDate, todayStr, pricingConfig]
  );

  const flexibleHint = useMemo(() => {
    if (quote.nights <= 0 || !quote.isAvailable) return null;
    return findFlexibleSavingsHint(
      startDate,
      quote.nights,
      quote.subtotal,
      todayStr,
      pricingConfig
    );
  }, [startDate, quote.nights, quote.subtotal, quote.isAvailable, todayStr, pricingConfig]);

  const formatDisplayPrice = formatPrice;

  const handleRangeChange = (newStart: string, newEnd: string) => {
    setErrorMsg('');
    setStartDate(newStart);
    setEndDate(newEnd);
    if (newStart && newEnd) {
      setShowCalendar(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isLoggedIn) {
      router.push(`/login?callbackUrl=/alojamientos/${propertyId}`);
      return;
    }

    if (!startDate || startDate < todayStr) {
      setErrorMsg('La fecha de llegada no puede ser anterior al día de hoy.');
      return;
    }

    if (!quote.isAvailable || quote.nights <= 0) {
      setErrorMsg(
        quote.validationError ||
          'Selecciona fechas disponibles para continuar con tu reserva.'
      );
      return;
    }

    setErrorMsg('');
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('propertyId', propertyId);
      formData.append('startDate', startDate);
      formData.append('endDate', endDate);
      formData.append('totalPrice', quote.totalPrice.toString());

      const res = await createBooking(formData);
      setConfirmedTotal(res?.totalPrice ?? quote.totalPrice);
      setIsSubmitting(false);
      setBookingSuccess(true);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(
        err?.message || 'Ocurrió un error al procesar tu reserva. Inténtalo de nuevo.'
      );
      setIsSubmitting(false);
    }
  };

  const displayNightlyPrice =
    quote.nights > 0 ? quote.averageNightlyPrice : pricingConfig.basePrice;
  const hasDiscount = quote.discountTotal > 0;
  const originalAvgPrice =
    quote.nights > 0 ? Math.round(quote.baseSubtotal / quote.nights) : pricingConfig.basePrice;

  if (bookingSuccess) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 p-6 rounded-3xl text-center space-y-4 animate-in fade-in zoom-in duration-300">
        <div className="w-12 h-12 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto shadow-md">
          <CheckCircleIcon className="w-7 h-7" />
        </div>
        <h3 className="text-xl font-bold text-emerald-900">¡Reserva Confirmada!</h3>
        <p className="text-sm text-emerald-700 leading-relaxed">
          Tu estadía de <strong>{quote.nights} {quote.nights === 1 ? 'noche' : 'noches'}</strong> ha sido registrada con tarifa garantizada.
        </p>
        <div className="bg-white/80 p-4 rounded-2xl border border-emerald-100 text-left text-xs space-y-2 text-slate-700">
          <div><span className="font-semibold text-slate-900">Llegada:</span> {formatDateSpanish(startDate)}</div>
          <div><span className="font-semibold text-slate-900">Salida:</span> {formatDateSpanish(endDate)}</div>
          <div>
            <span className="font-semibold text-slate-900">Total confirmado:</span>{' '}
            {formatPrice(confirmedTotal ?? quote.totalPrice)}
          </div>
        </div>
        <div className="pt-2 flex flex-col gap-2">
          <button
            onClick={() => router.push('/mis-reservas')}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm shadow-sm transition-all"
          >
            Ver mis reservas
          </button>
          <button
            onClick={() => setBookingSuccess(false)}
            className="text-xs text-emerald-700 hover:underline font-medium pt-1"
          >
            Realizar otra reserva
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <form
        id="booking-widget-form"
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 p-5 sm:p-6 rounded-3xl shadow-xl shadow-slate-200/50 space-y-5 pb-20 lg:pb-6"
      >
        {/* Encabezado de tarifa dinámica */}
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-baseline gap-2 flex-wrap">
              {hasDiscount && (
                <span className="text-sm font-bold text-slate-400 line-through">
                  {formatPrice(originalAvgPrice)}
                </span>
              )}
              <span className="text-2xl font-black text-slate-800">
                {formatDisplayPrice(displayNightlyPrice)}
              </span>
              <span className="text-slate-500 text-xs font-medium">
                {isEn ? '/ avg. night' : '/ noche prom.'}
              </span>
            </div>
            {formatReference(displayNightlyPrice) && (
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                Ref: {formatReference(displayNightlyPrice)}
              </p>
            )}
            <p className="text-[11px] text-emerald-700 font-semibold mt-0.5 flex items-center gap-1">
              <SparklesIcon className="w-3.5 h-3.5" />
              <span>
                {isEn
                  ? 'Best direct rate guaranteed on EcoBooking'
                  : 'Mejor tarifa directa garantizada en EcoBooking'}
              </span>
            </p>
          </div>
          {hasDiscount && (
            <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold px-2.5 py-1 rounded-full shrink-0">
              <TagIcon className="w-3 h-3" />
              {isEn ? 'Savings' : 'Ahorro'}
            </span>
          )}
        </div>

        {(errorMsg || (startDate && endDate && quote.validationError)) && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-medium">
            {errorMsg || quote.validationError}
          </div>
        )}

        {/* Contenedor de Fechas y Huéspedes */}
        <div className="space-y-3">
          <div className="border border-slate-300 rounded-2xl overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500 focus-within:border-emerald-500 transition-all">
            <button
              type="button"
              onClick={() => setShowCalendar((prev) => !prev)}
              className="w-full flex divide-x divide-slate-300 border-b border-slate-300 text-left bg-slate-50 hover:bg-slate-100/80 transition-colors"
            >
              <div className="p-3 flex-1 min-w-0">
                <span className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  Llegada
                </span>
                <span className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-800 truncate">
                  <CalendarDaysIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  {startDate ? formatDateSpanish(startDate) : 'Elegir fecha'}
                </span>
              </div>
              <div className="p-3 flex-1 min-w-0">
                <span className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  Salida
                </span>
                <span className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-800 truncate">
                  <CalendarDaysIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  {endDate ? formatDateSpanish(endDate) : 'Elegir fecha'}
                </span>
              </div>
            </button>

            <div className="p-3 bg-slate-50 hover:bg-slate-100/80 transition-colors">
              <label className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                Huéspedes
              </label>
              <select
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="w-full bg-transparent text-xs font-bold text-slate-800 mt-1 focus:outline-none cursor-pointer"
              >
                {Array.from({ length: maxGuests }, (_, i) => i + 1).map((num) => (
                  <option key={num} value={num}>
                    {num} {num === 1 ? 'huésped' : 'huéspedes'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Botón explícito para ver tarifas del calendario */}
          <button
            type="button"
            onClick={() => setShowCalendar((prev) => !prev)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs font-bold transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <CalendarDaysIcon className="w-4 h-4 text-emerald-600" />
              {showCalendar ? 'Ocultar calendario de precios' : 'Ver precios por día en el calendario'}
            </span>
            <ChevronDownIcon
              className={`w-4 h-4 transition-transform duration-200 ${showCalendar ? 'rotate-180' : ''}`}
            />
          </button>

          {showCalendar && (
            <EcoCalendar
              pricingConfig={pricingConfig}
              startDate={startDate}
              endDate={endDate}
              onRangeChange={handleRangeChange}
              mode="guest"
              compact
            />
          )}

          {/* Sugeridor Eco-Ahorro de fechas flexibles */}
          {flexibleHint && (
            <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/80 flex items-center justify-between gap-2">
              <div className="text-[11px] text-emerald-900 leading-snug">
                <span className="font-extrabold">Eco-Ahorro:</span> viajando del{' '}
                <strong>{formatDateSpanish(flexibleHint.suggestedStartDate)}</strong> al{' '}
                <strong>{formatDateSpanish(flexibleHint.suggestedEndDate)}</strong> ahorras{' '}
                <strong className="text-emerald-700">{formatPrice(flexibleHint.savingsAmount)}</strong>.
              </div>
              <button
                type="button"
                onClick={() => {
                  setStartDate(flexibleHint.suggestedStartDate);
                  setEndDate(flexibleHint.suggestedEndDate);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold shrink-0 transition-colors"
              >
                Aplicar
              </button>
            </div>
          )}

          {/* Desglose transparente de precios */}
          {quote.nights > 0 ? (
            <div className="space-y-2.5 text-xs text-slate-600 pt-2 border-t border-slate-100">
              <div className="flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => setShowNightBreakdown((prev) => !prev)}
                  className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-emerald-700 underline decoration-dotted underline-offset-4"
                >
                  <span>
                    {quote.nights} {quote.nights === 1 ? 'noche' : 'noches'} (ver detalle por fecha)
                  </span>
                  <ChevronDownIcon
                    className={`w-3.5 h-3.5 transition-transform ${showNightBreakdown ? 'rotate-180' : ''}`}
                  />
                </button>
                <span className="font-semibold text-slate-800">
                  {formatPrice(quote.baseSubtotal)}
                </span>
              </div>

              {showNightBreakdown && (
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 space-y-1.5 max-h-44 overflow-y-auto">
                  {quote.nightlyBreakdown.map((night) => (
                    <div
                      key={night.date}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-slate-700">
                          {formatDateSpanish(night.date)}
                        </span>
                        <span className="text-slate-400 ml-1.5 truncate">
                          · {night.appliedRuleLabel}
                        </span>
                      </div>
                      <span className="font-bold text-slate-800 shrink-0">
                        {formatPrice(night.finalPrice)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {hasDiscount && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>{quote.discountLabels[0] || 'Descuento aplicado'}</span>
                  <span>-{formatPrice(quote.discountTotal)}</span>
                </div>
              )}

              {quote.cleaningFee > 0 ? (
                <div className="flex justify-between">
                  <span>Tarifa de aseo (pago único)</span>
                  <span className="font-semibold text-slate-800">{formatPrice(quote.cleaningFee)}</span>
                </div>
              ) : (
                <div className="flex justify-between text-emerald-700">
                  <span>Servicio de aseo</span>
                  <span className="font-bold">Incluido</span>
                </div>
              )}

              <div className="flex justify-between text-sm font-black text-slate-900 pt-2.5 border-t border-slate-200">
                <span>{isEn ? 'Total' : 'Total a pagar'}</span>
                <div className="text-right">
                  <span className="text-emerald-600 block">{formatDisplayPrice(quote.totalPrice)}</span>
                  {currency !== 'COP' && (
                    <span className="text-[10px] font-semibold text-slate-400 block">
                      ({formatReference(quote.totalPrice)} · {isEn ? 'approx. FX' : 'tasa ref.'})
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded-xl border border-amber-200 font-medium text-center">
              Selecciona tus fechas en el calendario para ver el desglose exacto por noche.
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || (isLoggedIn && !quote.isAvailable)}
            className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-2xl font-bold text-base shadow-md hover:shadow-lg hover:-translate-y-[1px] active:translate-y-0 transition-all flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>{isEn ? 'Confirming...' : 'Confirmando...'}</span>
              </>
            ) : isLoggedIn ? (
              <span>{isEn ? 'Book now' : 'Reservar ahora'}</span>
            ) : (
              <span>{isEn ? 'Sign in to book' : 'Iniciar sesión para reservar'}</span>
            )}
          </button>

          <div className="text-center text-slate-400 text-[11px]">
            {isEn
              ? 'No hidden fees · Flexible cancellation guaranteed.'
              : 'Sin cargos ocultos · Cancelación flexible garantizada.'}
          </div>
        </div>
      </form>

      {/* Barra inferior fija (Sticky Bar) en móvil para reducir abandono */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-3 shadow-[0_-6px_20px_rgba(15,23,42,0.08)] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-black text-slate-900 leading-tight">
            {quote.nights > 0 ? formatPrice(quote.totalPrice) : formatPrice(pricingConfig.basePrice)}
            <span className="text-[11px] font-medium text-slate-500 ml-1">
              {quote.nights > 0 ? `total · ${quote.nights} ${quote.nights === 1 ? 'noche' : 'noches'}` : '/ noche'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowCalendar(true);
              document.getElementById('booking-widget-form')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="text-[11px] font-bold text-emerald-700 underline truncate block"
          >
            {startDate && endDate
              ? `${formatDateSpanish(startDate)} – ${formatDateSpanish(endDate)}`
              : 'Elegir fechas'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            const form = document.getElementById('booking-widget-form') as HTMLFormElement | null;
            if (form) form.requestSubmit();
          }}
          disabled={isSubmitting || (isLoggedIn && !quote.isAvailable)}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-xl font-extrabold text-xs shrink-0 shadow-sm"
        >
          {isLoggedIn ? 'Reservar' : 'Ingresar'}
        </button>
      </div>
    </>
  );
}
