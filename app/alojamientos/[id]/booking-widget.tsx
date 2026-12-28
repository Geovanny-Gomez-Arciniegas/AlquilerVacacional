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
  formatDateToLocal,
  getLocalTodayDateString,
  addDaysToDateString,
} from '@/app/lib/utils';
import { getLocalizedPropertyPath } from '@/app/lib/i18n';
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
  const formatDate = (d: string) => formatDateToLocal(d, isEn ? 'en-US' : 'es-ES');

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
      router.push(
        `/login?callbackUrl=${encodeURIComponent(getLocalizedPropertyPath(propertyId, locale))}`
      );
      return;
    }

    if (!startDate || startDate < todayStr) {
      setErrorMsg(
        isEn
          ? 'Check-in date cannot be earlier than today.'
          : 'La fecha de llegada no puede ser anterior al día de hoy.'
      );
      return;
    }

    if (!quote.isAvailable || quote.nights <= 0) {
      setErrorMsg(
        quote.validationError ||
          (isEn
            ? 'Please select available dates to continue with your booking.'
            : 'Selecciona fechas disponibles para continuar con tu reserva.')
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
      <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 p-6 rounded-3xl text-center space-y-4 animate-in fade-in zoom-in duration-300">
        <div className="w-12 h-12 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto shadow-md">
          <CheckCircleIcon className="w-7 h-7" />
        </div>
        <h3 className="text-xl font-bold text-emerald-900 dark:text-emerald-200">
          {isEn ? 'Booking Confirmed!' : '¡Reserva Confirmada!'}
        </h3>
        <p className="text-sm text-emerald-700 dark:text-emerald-300 leading-relaxed">
          {isEn ? (
            <>
              Your stay of{' '}
              <strong>
                {quote.nights} {quote.nights === 1 ? 'night' : 'nights'}
              </strong>{' '}
              has been registered with our guaranteed direct rate.
            </>
          ) : (
            <>
              Tu estadía de{' '}
              <strong>
                {quote.nights} {quote.nights === 1 ? 'noche' : 'noches'}
              </strong>{' '}
              ha sido registrada con tarifa garantizada.
            </>
          )}
        </p>
        <div className="bg-white/80 dark:bg-slate-900/70 p-4 rounded-2xl border border-emerald-100 dark:border-emerald-800/50 text-left text-xs space-y-2 text-slate-700 dark:text-slate-300">
          <div>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {isEn ? 'Check-in:' : 'Llegada:'}
            </span>{' '}
            {formatDate(startDate)}
          </div>
          <div>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {isEn ? 'Check-out:' : 'Salida:'}
            </span>{' '}
            {formatDate(endDate)}
          </div>
          <div>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {isEn ? 'Confirmed total:' : 'Total confirmado:'}
            </span>{' '}
            {formatPrice(confirmedTotal ?? quote.totalPrice)}
          </div>
        </div>
        <div className="pt-2 flex flex-col gap-2">
          <button
            onClick={() => router.push('/mis-reservas')}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm shadow-sm transition-all"
          >
            {isEn ? 'View my bookings' : 'Ver mis reservas'}
          </button>
          <button
            onClick={() => setBookingSuccess(false)}
            className="text-xs text-emerald-700 dark:text-emerald-300 hover:underline font-medium pt-1"
          >
            {isEn ? 'Make another booking' : 'Realizar otra reserva'}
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
        className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 p-5 sm:p-6 rounded-3xl shadow-xl shadow-slate-200/50 dark:shadow-none space-y-5 pb-20 lg:pb-6"
      >
        {/* Encabezado de tarifa dinámica */}
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-700/80 pb-4">
          <div>
            <div className="flex items-baseline gap-2 flex-wrap">
              {hasDiscount && (
                <span className="text-sm font-bold text-slate-400 line-through">
                  {formatPrice(originalAvgPrice)}
                </span>
              )}
              <span className="text-2xl font-black text-slate-800 dark:text-slate-100">
                {formatDisplayPrice(displayNightlyPrice)}
              </span>
              <span className="text-slate-500 dark:text-slate-400 text-xs font-medium">
                {isEn ? '/ avg. night' : '/ noche prom.'}
              </span>
            </div>
            {formatReference(displayNightlyPrice) && (
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                Ref: {formatReference(displayNightlyPrice)}
              </p>
            )}
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5 flex items-center gap-1">
              <SparklesIcon className="w-3.5 h-3.5" />
              <span>
                {isEn
                  ? 'Best direct rate guaranteed on EcoBooking'
                  : 'Mejor tarifa directa garantizada en EcoBooking'}
              </span>
            </p>
          </div>
          {hasDiscount && (
            <span className="inline-flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-[10px] font-extrabold px-2.5 py-1 rounded-full shrink-0">
              <TagIcon className="w-3 h-3" />
              {isEn ? 'Savings' : 'Ahorro'}
            </span>
          )}
        </div>

        {(errorMsg || (startDate && endDate && quote.validationError)) && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 rounded-xl text-rose-700 dark:text-rose-200 text-xs font-medium">
            {errorMsg || quote.validationError}
          </div>
        )}

        {/* Contenedor de Fechas y Huéspedes */}
        <div className="space-y-3">
          <div className="border border-slate-300 dark:border-slate-600 rounded-2xl overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500 focus-within:border-emerald-500 transition-all">
            <button
              type="button"
              onClick={() => setShowCalendar((prev) => !prev)}
              className="w-full flex divide-x divide-slate-300 dark:divide-slate-600 border-b border-slate-300 dark:border-slate-600 text-left bg-slate-50 dark:bg-slate-900/70 hover:bg-slate-100/80 dark:hover:bg-slate-900 transition-colors"
            >
              <div className="p-3 flex-1 min-w-0">
                <span className="block text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                  {isEn ? 'Check-in' : 'Llegada'}
                </span>
                <span className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                  <CalendarDaysIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  {startDate ? formatDate(startDate) : isEn ? 'Choose date' : 'Elegir fecha'}
                </span>
              </div>
              <div className="p-3 flex-1 min-w-0">
                <span className="block text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                  {isEn ? 'Check-out' : 'Salida'}
                </span>
                <span className="mt-1 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                  <CalendarDaysIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  {endDate ? formatDate(endDate) : isEn ? 'Choose date' : 'Elegir fecha'}
                </span>
              </div>
            </button>

            <div className="p-3 bg-slate-50 dark:bg-slate-900/70 hover:bg-slate-100/80 dark:hover:bg-slate-900 transition-colors">
              <label className="block text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                {isEn ? 'Guests' : 'Huéspedes'}
              </label>
              <select
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="w-full bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 dark:[color-scheme:dark] mt-1 focus:outline-none cursor-pointer"
              >
                {Array.from({ length: maxGuests }, (_, i) => i + 1).map((num) => (
                  <option key={num} value={num}>
                    {num}{' '}
                    {isEn
                      ? num === 1
                        ? 'guest'
                        : 'guests'
                      : num === 1
                        ? 'huésped'
                        : 'huéspedes'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Botón explícito para ver tarifas del calendario */}
          <button
            type="button"
            onClick={() => setShowCalendar((prev) => !prev)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/70 border border-emerald-100 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <CalendarDaysIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              {showCalendar
                ? isEn
                  ? 'Hide price calendar'
                  : 'Ocultar calendario de precios'
                : isEn
                  ? 'View daily prices on calendar'
                  : 'Ver precios por día en el calendario'}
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
            <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/60 dark:to-teal-950/60 border border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between gap-2">
              <div className="text-[11px] text-emerald-900 dark:text-emerald-200 leading-snug">
                {isEn ? (
                  <>
                    <span className="font-extrabold">Eco-Savings:</span> staying{' '}
                    <strong>{formatDate(flexibleHint.suggestedStartDate)}</strong> to{' '}
                    <strong>{formatDate(flexibleHint.suggestedEndDate)}</strong> saves you{' '}
                    <strong className="text-emerald-700 dark:text-emerald-300">
                      {formatPrice(flexibleHint.savingsAmount)}
                    </strong>
                    .
                  </>
                ) : (
                  <>
                    <span className="font-extrabold">Eco-Ahorro:</span> viajando del{' '}
                    <strong>{formatDate(flexibleHint.suggestedStartDate)}</strong> al{' '}
                    <strong>{formatDate(flexibleHint.suggestedEndDate)}</strong> ahorras{' '}
                    <strong className="text-emerald-700 dark:text-emerald-300">
                      {formatPrice(flexibleHint.savingsAmount)}
                    </strong>
                    .
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setStartDate(flexibleHint.suggestedStartDate);
                  setEndDate(flexibleHint.suggestedEndDate);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold shrink-0 transition-colors"
              >
                {isEn ? 'Apply' : 'Aplicar'}
              </button>
            </div>
          )}

          {/* Desglose transparente de precios */}
          {quote.nights > 0 ? (
            <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-700/80">
              <div className="flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => setShowNightBreakdown((prev) => !prev)}
                  className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-400 underline decoration-dotted underline-offset-4"
                >
                  <span>
                    {quote.nights}{' '}
                    {isEn
                      ? `${quote.nights === 1 ? 'night' : 'nights'} (view nightly breakdown)`
                      : `${quote.nights === 1 ? 'noche' : 'noches'} (ver detalle por fecha)`}
                  </span>
                  <ChevronDownIcon
                    className={`w-3.5 h-3.5 transition-transform ${showNightBreakdown ? 'rotate-180' : ''}`}
                  />
                </button>
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {formatPrice(quote.baseSubtotal)}
                </span>
              </div>

              {showNightBreakdown && (
                <div className="bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-700 rounded-xl p-3 space-y-1.5 max-h-44 overflow-y-auto">
                  {quote.nightlyBreakdown.map((night) => (
                    <div
                      key={night.date}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          {formatDate(night.date)}
                        </span>
                        <span className="text-slate-400 ml-1.5 truncate">
                          · {night.appliedRuleLabel}
                        </span>
                      </div>
                      <span className="font-bold text-slate-800 dark:text-slate-100 shrink-0">
                        {formatPrice(night.finalPrice)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {hasDiscount && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-semibold">
                  <span>
                    {quote.discountLabels[0] ||
                      (isEn ? 'Applied discount' : 'Descuento aplicado')}
                  </span>
                  <span>-{formatPrice(quote.discountTotal)}</span>
                </div>
              )}

              {quote.cleaningFee > 0 ? (
                <div className="flex justify-between">
                  <span>
                    {isEn ? 'Cleaning fee (one-time)' : 'Tarifa de aseo (pago único)'}
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">{formatPrice(quote.cleaningFee)}</span>
                </div>
              ) : (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>{isEn ? 'Cleaning service' : 'Servicio de aseo'}</span>
                  <span className="font-bold">{isEn ? 'Included' : 'Incluido'}</span>
                </div>
              )}

              <div className="flex justify-between text-sm font-black text-slate-900 dark:text-slate-100 pt-2.5 border-t border-slate-200 dark:border-slate-700">
                <span>{isEn ? 'Total' : 'Total a pagar'}</span>
                <div className="text-right">
                  <span className="text-emerald-600 dark:text-emerald-400 block">{formatDisplayPrice(quote.totalPrice)}</span>
                  {currency !== 'COP' && (
                    <span className="text-[10px] font-semibold text-slate-400 block">
                      ({formatReference(quote.totalPrice)} · {isEn ? 'approx. FX' : 'tasa ref.'})
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-amber-700 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 p-2.5 rounded-xl border border-amber-200 dark:border-amber-800/60 font-medium text-center">
              {isEn
                ? 'Select your dates on the calendar to view the exact nightly breakdown.'
                : 'Selecciona tus fechas en el calendario para ver el desglose exacto por noche.'}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || (isLoggedIn && !quote.isAvailable)}
            className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white rounded-2xl font-bold text-base shadow-md hover:shadow-lg hover:-translate-y-[1px] active:translate-y-0 transition-all flex items-center justify-center gap-2"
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
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-4 py-3 shadow-[0_-6px_20px_rgba(15,23,42,0.08)] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-black text-slate-900 dark:text-slate-100 leading-tight">
            {quote.nights > 0 ? formatPrice(quote.totalPrice) : formatPrice(pricingConfig.basePrice)}
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 ml-1">
              {quote.nights > 0
                ? isEn
                  ? `total · ${quote.nights} ${quote.nights === 1 ? 'night' : 'nights'}`
                  : `total · ${quote.nights} ${quote.nights === 1 ? 'noche' : 'noches'}`
                : isEn
                  ? '/ night'
                  : '/ noche'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowCalendar(true);
              document.getElementById('booking-widget-form')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 underline truncate block"
          >
            {startDate && endDate
              ? `${formatDate(startDate)} – ${formatDate(endDate)}`
              : isEn
                ? 'Choose dates'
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
          {isLoggedIn ? (isEn ? 'Book' : 'Reservar') : isEn ? 'Sign in' : 'Ingresar'}
        </button>
      </div>
    </>
  );
}
