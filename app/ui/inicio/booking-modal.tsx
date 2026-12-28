'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { PropertyWithPrimaryImage } from '@/app/lib/definitions';
import { createBooking } from '@/app/lib/actions';
import { useCurrency } from '@/app/ui/currency-context';
import {
  getLocalizedPropertyPath,
  getLocalizedPropertyText,
  translateCategoryLabel,
} from '@/app/lib/i18n';
import {
  getLocalTodayDateString,
  addDaysToDateString,
  getNightsBetween,
} from '@/app/lib/utils';
import { 
  XMarkIcon, 
  CalendarDaysIcon, 
  UsersIcon,
  CheckCircleIcon,
  SparklesIcon
} from '@heroicons/react/24/outline';

interface BookingModalProps {
  property: PropertyWithPrimaryImage;
  isOpen: boolean;
  onClose: () => void;
  isLoggedIn?: boolean;
}

export default function BookingModal({ property, isOpen, onClose, isLoggedIn = false }: BookingModalProps) {
  const router = useRouter();
  const { locale, formatPrice } = useCurrency();
  const isEn = locale === 'en';
  const { title: localizedTitle } = getLocalizedPropertyText(property, locale);
  const [checkIn, setCheckIn] = useState(() =>
    addDaysToDateString(getLocalTodayDateString(), 1)
  );
  const [checkOut, setCheckOut] = useState(() =>
    addDaysToDateString(getLocalTodayDateString(), 3)
  );
  const [guests, setGuests] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [confirmationCode, setConfirmationCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const todayStr = getLocalTodayDateString();
  const minCheckOut = addDaysToDateString(checkIn || todayStr, 1);

  const handleClose = () => {
    const currentToday = getLocalTodayDateString();
    setCheckIn(addDaysToDateString(currentToday, 1));
    setCheckOut(addDaysToDateString(currentToday, 3));
    setGuests(1);
    setIsConfirmed(false);
    setErrorMsg('');
    onClose();
  };

  const handleCheckInChange = (value: string) => {
    if (!value) {
      setCheckIn('');
      return;
    }
    const validCheckIn = value < todayStr ? todayStr : value;
    setCheckIn(validCheckIn);

    const nextMinCheckOut = addDaysToDateString(validCheckIn, 1);
    if (!checkOut || checkOut < nextMinCheckOut) {
      setCheckOut(nextMinCheckOut);
    }
  };

  const handleCheckOutChange = (value: string) => {
    if (!value) {
      setCheckOut('');
      return;
    }
    const validCheckOut = value < minCheckOut ? minCheckOut : value;
    setCheckOut(validCheckOut);
  };

  if (!isOpen) return null;

  // Calcular noches y montos (cobro limpio al huésped, sin recargo de comisión de servicio)
  const nights = getNightsBetween(checkIn, checkOut);
  let subtotal = 0;
  let cleaningFee = 0;
  let total = 0;

  if (nights > 0) {
    subtotal = property.price_per_night * nights;
    cleaningFee = Math.max(0, Math.round(Number(property.cleaning_fee) || 0));
    total = subtotal + cleaningFee;
  }

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isLoggedIn) {
      router.push(`/login?callbackUrl=${encodeURIComponent(getLocalizedPropertyPath(property.id, locale))}`);
      return;
    }

    if (!checkIn || checkIn < todayStr) {
      setErrorMsg(
        isEn
          ? 'Check-in date cannot be earlier than today.'
          : 'La fecha de entrada no puede ser anterior al día de hoy.'
      );
      return;
    }

    if (nights <= 0) {
      setErrorMsg(
        isEn
          ? 'Check-out date must be at least one day after check-in.'
          : 'La fecha de salida debe ser al menos un día posterior a la de entrada.'
      );
      return;
    }

    setErrorMsg('');
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('propertyId', property.id);
      formData.append('startDate', checkIn);
      formData.append('endDate', checkOut);
      formData.append('totalPrice', total.toString());

      await createBooking(formData);
      
      const randomNum =
        typeof crypto !== 'undefined' && crypto.getRandomValues
          ? 100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)
          : property.id.slice(0, 6).toUpperCase();
      const randCode = 'EB-' + randomNum;
      setConfirmationCode(randCode);
      setIsConfirmed(true);
    } catch (err) {
      console.error(err);
      setErrorMsg(
        isEn
          ? 'An error occurred while processing your booking.'
          : 'Ocurrió un error al procesar la reserva.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" 
        onClick={handleClose}
      />

      {/* Modal Content */}
      <div className="relative w-full max-w-lg bg-white dark:bg-slate-800 rounded-3xl shadow-2xl overflow-hidden border border-slate-100 dark:border-slate-700 z-10 max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex-shrink-0">
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <SparklesIcon className="w-5 h-5 text-emerald-500" />
            <span>{isEn ? 'Book Stay' : 'Reservar Alojamiento'}</span>
          </h3>
          <button 
            onClick={handleClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-6 flex-1">
          {!isConfirmed ? (
            <form onSubmit={handleBook} className="space-y-6">
              {errorMsg && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 rounded-xl text-rose-700 dark:text-rose-200 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              {/* Información Propiedad Rápida */}
              <div className="flex gap-4 p-3 bg-slate-50 dark:bg-slate-900/70 rounded-2xl border border-slate-100 dark:border-slate-700">
                <div className="relative w-20 h-20 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800">
                  {property.image_url && (
                    <Image
                      src={property.image_url}
                      alt={localizedTitle}
                      fill
                      sizes="80px"
                      className="object-cover"
                      unoptimized
                    />
                  )}
                </div>
                <div className="flex flex-col justify-center">
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full w-max">
                    {translateCategoryLabel(property.category, locale)}
                  </span>
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 line-clamp-1 mt-1">
                    {localizedTitle}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{property.city}</p>
                  <p className="text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-1">
                    {formatPrice(property.price_per_night)}{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      {isEn ? '/ night' : '/ noche'}
                    </span>
                  </p>
                </div>
              </div>

              {/* Fechas */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <CalendarDaysIcon className="w-4 h-4 text-emerald-500" />
                    {isEn ? 'Check-in' : 'Entrada (Check-in)'}
                  </label>
                  <input 
                    type="date"
                    required
                    value={checkIn}
                    onChange={(e) => handleCheckInChange(e.target.value)}
                    min={todayStr}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-slate-700 dark:text-slate-200 dark:[color-scheme:dark]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <CalendarDaysIcon className="w-4 h-4 text-emerald-500" />
                    {isEn ? 'Check-out' : 'Salida (Check-out)'}
                  </label>
                  <input 
                    type="date"
                    required
                    value={checkOut}
                    onChange={(e) => handleCheckOutChange(e.target.value)}
                    min={minCheckOut}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-slate-700 dark:text-slate-200 dark:[color-scheme:dark]"
                  />
                </div>
              </div>

              {/* Huéspedes */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <UsersIcon className="w-4 h-4 text-emerald-500" />
                  {isEn ? 'Number of Guests' : 'Número de Huéspedes'}
                </label>
                <select 
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-slate-700 dark:text-slate-200 dark:[color-scheme:dark]"
                >
                  {Array.from({ length: property.max_guests }, (_, i) => i + 1).map((num) => (
                    <option key={num} value={num}>
                      {num}{' '}
                      {isEn
                        ? num === 1
                          ? 'Guest'
                          : 'Guests'
                        : num === 1
                          ? 'Huésped'
                          : 'Huéspedes'}{' '}
                      (Max. {property.max_guests})
                    </option>
                  ))}
                </select>
              </div>

              {/* Desglose de Precios */}
              {nights > 0 ? (
                <div className="p-4 bg-slate-50/50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-700 rounded-2xl space-y-3">
                  <div className="flex justify-between text-sm text-slate-600 dark:text-slate-300">
                    <span>
                      {formatPrice(property.price_per_night)} x {nights}{' '}
                      {isEn
                        ? nights === 1
                          ? 'night'
                          : 'nights'
                        : nights === 1
                          ? 'noche'
                          : 'noches'}
                    </span>
                    <span>{formatPrice(subtotal)}</span>
                  </div>
                  {cleaningFee > 0 ? (
                    <div className="flex justify-between text-sm text-slate-600 dark:text-slate-300">
                      <span>{isEn ? 'Cleaning fee (one-time)' : 'Tarifa de aseo (pago único)'}</span>
                      <span>{formatPrice(cleaningFee)}</span>
                    </div>
                  ) : (
                    <div className="flex justify-between text-sm text-emerald-700 dark:text-emerald-400">
                      <span>{isEn ? 'Cleaning service' : 'Servicio de aseo'}</span>
                      <span className="font-bold">{isEn ? 'Included' : 'Incluido'}</span>
                    </div>
                  )}
                  <hr className="border-slate-100 dark:border-slate-700" />
                  <div className="flex justify-between text-base font-extrabold text-slate-800 dark:text-slate-100">
                    <span>{isEn ? 'Total' : 'Total a pagar'}</span>
                    <span className="text-emerald-600 dark:text-emerald-400">{formatPrice(total)}</span>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-amber-50 dark:bg-amber-950/50 border border-amber-100 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 rounded-2xl text-xs text-center">
                  {isEn
                    ? 'Select a check-out date after check-in to calculate your stay price.'
                    : 'Selecciona una fecha de salida posterior a la fecha de entrada para ver el cálculo del precio.'}
                </div>
              )}

              {/* Botón de Confirmación */}
              <button 
                type="submit"
                disabled={isSubmitting || (isLoggedIn && nights <= 0)}
                className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-200 dark:disabled:bg-slate-700 text-white font-extrabold text-base rounded-2xl shadow-lg shadow-emerald-100 dark:shadow-none disabled:shadow-none hover:shadow-emerald-200 hover:-translate-y-[1px] active:translate-y-0 transition-all cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{isEn ? 'Confirming...' : 'Confirmando...'}</span>
                  </>
                ) : isLoggedIn ? (
                  <span>{isEn ? 'Confirm & Book' : 'Confirmar y Reservar'}</span>
                ) : (
                  <span>{isEn ? 'Sign in to book' : 'Iniciar sesión para reservar'}</span>
                )}
              </button>
            </form>
          ) : (
            /* Pantalla de reserva exitosa */
            <div className="py-8 px-4 flex flex-col items-center text-center space-y-4 animate-in fade-in zoom-in-95 duration-300">
              <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-100 dark:border-emerald-800/60 text-emerald-500 rounded-full flex items-center justify-center animate-bounce-slow">
                <CheckCircleIcon className="w-10 h-10" />
              </div>
              <h4 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">
                {isEn ? 'Booking Confirmed!' : '¡Reserva Confirmada!'}
              </h4>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-sm">
                {isEn ? (
                  <>
                    We have registered your booking for{' '}
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {localizedTitle}
                    </span>
                    . Everything is ready for your trip.
                  </>
                ) : (
                  <>
                    Hemos registrado tu reserva para{' '}
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {localizedTitle}
                    </span>
                    . Todo está listo para tu viaje.
                  </>
                )}
              </p>

              <div className="w-full bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-700 rounded-2xl p-4 space-y-2.5 text-left text-xs text-slate-600 dark:text-slate-300">
                <div className="flex justify-between">
                  <span className="font-bold">
                    {isEn ? 'Confirmation Code:' : 'Código de Confirmación:'}
                  </span>
                  <span className="font-extrabold text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-100 dark:border-emerald-800/60 px-2.5 py-0.5 rounded-md text-[13px]">{confirmationCode}</span>
                </div>
                <div className="flex justify-between">
                  <span>{isEn ? 'Dates:' : 'Fechas:'}</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {checkIn} {isEn ? 'to' : 'hasta'} {checkOut} ({nights}{' '}
                    {isEn ? (nights === 1 ? 'night' : 'nights') : nights === 1 ? 'noche' : 'noches'})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{isEn ? 'Guests:' : 'Huéspedes:'}</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">{guests}</span>
                </div>
                <div className="flex justify-between">
                  <span>{isEn ? 'Total Paid:' : 'Total Pagado:'}</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{formatPrice(total)}</span>
                </div>
              </div>

              <div className="pt-4 w-full">
                <button
                  onClick={handleClose}
                  className="w-full py-3 bg-slate-800 dark:bg-emerald-600 hover:bg-slate-900 dark:hover:bg-emerald-500 text-white font-bold text-sm rounded-xl transition-colors cursor-pointer"
                >
                  {isEn ? 'Close' : 'Cerrar'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
