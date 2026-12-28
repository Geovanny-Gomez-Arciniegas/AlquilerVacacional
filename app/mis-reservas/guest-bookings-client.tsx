'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormattedBooking } from '@/app/lib/definitions';
import { cancelBooking } from '@/app/lib/actions';
import { formatDateToLocal } from '@/app/lib/utils';
import { useCurrency } from '@/app/ui/currency-context';
import { getLocalizedPropertyPath } from '@/app/lib/i18n';
import { buildWhatsAppUrl, formatPhoneDisplay } from '@/app/lib/phone';
import { 
  CalendarIcon, 
  MapPinIcon, 
  CheckCircleIcon, 
  XCircleIcon,
  ClockIcon,
  ChevronRightIcon,
  ChatBubbleLeftRightIcon,
  PhoneIcon,
  LockClosedIcon,
} from '@heroicons/react/24/outline';

interface GuestBookingsClientProps {
  bookings: FormattedBooking[];
}

export default function GuestBookingsClient({ bookings }: GuestBookingsClientProps) {
  const router = useRouter();
  const { locale, formatPrice } = useCurrency();
  const isEn = locale === 'en';
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [openingChatId, setOpeningChatId] = useState<string | null>(null);

  const handleOpenChat = async (booking: FormattedBooking) => {
    if (!booking.property_id || openingChatId) return;
    setOpeningChatId(booking.id);
    try {
      const res = await fetch('/api/messages/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: booking.property_id,
          bookingId: booking.id,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.conversationId) {
        router.push(`/mensajes?c=${data.conversationId}`);
      } else {
        router.push('/mensajes');
      }
    } catch {
      router.push('/mensajes');
    } finally {
      setOpeningChatId(null);
    }
  };

  const formatDate = (dateStr: string) => {
    return formatDateToLocal(dateStr, isEn ? 'en-US' : 'es-ES');
  };

  const handleCancel = async (bookingId: string) => {
    if (
      !confirm(
        isEn
          ? 'Are you sure you want to cancel this booking?'
          : '¿Estás seguro de que deseas cancelar esta reserva?'
      )
    )
      return;
    setCancellingId(bookingId);
    try {
      await cancelBooking(bookingId);
    } catch (err) {
      console.error(err);
      alert(isEn ? 'Could not cancel the booking.' : 'No se pudo cancelar la reserva.');
    } finally {
      setCancellingId(null);
    }
  };

  const activeBookings = bookings.filter(b => b.status !== 'cancelled');
  const cancelledBookings = bookings.filter(b => b.status === 'cancelled');

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-300">
      
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-3xl p-8 text-white relative overflow-hidden shadow-md">
        <div className="relative z-10 space-y-2">
          <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
            {isEn ? 'Guest Portal' : 'Portal de Huésped'}
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight">
            {isEn ? 'My Sustainable Bookings' : 'Mis Reservas Sostenibles'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl font-light">
            {isEn
              ? 'Manage your upcoming stays, review your travel history, and check your booking status.'
              : 'Gestiona tus próximas estadías, revisa el historial de viajes y consulta el estado de tus reservas.'}
          </p>
        </div>
      </div>

      {/* Stats rápidas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-5 rounded-2xl shadow-sm">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            {isEn ? 'Active Bookings' : 'Reservas Activas'}
          </div>
          <div className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">{activeBookings.length}</div>
        </div>
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-5 rounded-2xl shadow-sm">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            {isEn ? 'Cancelled Bookings' : 'Reservas Canceladas'}
          </div>
          <div className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">{cancelledBookings.length}</div>
        </div>
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-5 rounded-2xl shadow-sm">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            {isEn ? 'Total Trips' : 'Total de Viajes'}
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{bookings.length}</div>
        </div>
      </div>

      {/* Lista de Reservas Activas */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
          <CalendarIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          <span>{isEn ? 'Upcoming Stays' : 'Próximas Estadías'}</span>
        </h2>

        {activeBookings.length > 0 ? (
          <div className="grid grid-cols-1 gap-4">
            {activeBookings.map((b) => (
              <div 
                key={b.id} 
                className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row gap-6 items-start md:items-center justify-between"
              >
                <div className="flex gap-4 items-center">
                  <div className="relative w-20 h-20 bg-slate-100 dark:bg-slate-700 rounded-2xl overflow-hidden shrink-0">
                    {b.property_image ? (
                      <Image
                        src={b.property_image}
                        alt={b.property_title}
                        fill
                        sizes="80px"
                        className="object-cover"
                        unoptimized
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-300 dark:text-slate-500 text-xs font-bold">Eco</div>
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                        {b.status === 'confirmed'
                          ? isEn
                            ? 'Confirmed'
                            : 'Confirmada'
                          : isEn
                            ? 'Pending'
                            : 'Pendiente'}
                      </span>
                    </div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">{b.property_title}</h3>
                    <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                      <MapPinIcon className="w-3.5 h-3.5 text-emerald-500" />
                      <span>{b.property_city}</span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                      <span className="font-semibold">{formatDate(b.start_date)}</span> - <span className="font-semibold">{formatDate(b.end_date)}</span>
                    </div>
                    {b.status === 'confirmed' && b.host_phone ? (
                      <div className="pt-1.5">
                        <a
                          href={buildWhatsAppUrl(
                            b.host_phone,
                            isEn
                              ? `Hi${b.host_name ? ` ${b.host_name}` : ''}! I have a confirmed booking on EcoBooking for "${b.property_title}" (${formatDate(b.start_date)} - ${formatDate(b.end_date)}).`
                              : `¡Hola${b.host_name ? ` ${b.host_name}` : ''}! Tengo una reserva confirmada en EcoBooking para "${b.property_title}" (${formatDate(b.start_date)} - ${formatDate(b.end_date)}).`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-extrabold transition-colors"
                        >
                          <PhoneIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>
                            WhatsApp{b.host_name ? ` (${b.host_name})` : ''}:{' '}
                            {formatPhoneDisplay(b.host_phone)}
                          </span>
                        </a>
                      </div>
                    ) : b.status === 'pending' ? (
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1 pt-1">
                        <LockClosedIcon className="w-3 h-3 shrink-0" />
                        <span>
                          {isEn
                            ? "Host's direct WhatsApp unlocks once booking is confirmed."
                            : 'El WhatsApp directo del anfitrión se habilita al confirmarse la reserva.'}
                        </span>
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row md:flex-col items-start md:items-end gap-3 w-full md:w-auto pt-4 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-700">
                  <div className="text-left md:text-right">
                    <div className="text-[10px] uppercase font-bold text-slate-400">
                      {isEn ? 'Total paid' : 'Total pagado'}
                    </div>
                    <div className="text-lg font-black text-emerald-600 dark:text-emerald-400">{formatPrice(b.total_price)}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    {b.property_id && (
                      <button
                        type="button"
                        onClick={() => handleOpenChat(b)}
                        disabled={openingChatId === b.id}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <ChatBubbleLeftRightIcon className="w-3.5 h-3.5" />
                        <span>
                          {openingChatId === b.id
                            ? isEn
                              ? 'Opening...'
                              : 'Abriendo...'
                            : isEn
                              ? 'Message host'
                              : 'Mensaje al anfitrión'}
                        </span>
                      </button>
                    )}
                    {b.property_id && (
                      <Link
                        href={getLocalizedPropertyPath(b.property_id, locale)}
                        className="px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors"
                      >
                        {isEn ? 'View property' : 'Ver propiedad'}
                      </Link>
                    )}
                    <button
                      onClick={() => handleCancel(b.id)}
                      disabled={cancellingId === b.id}
                      className="px-4 py-2 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-bold transition-colors disabled:opacity-50"
                    >
                      {cancellingId === b.id
                        ? isEn
                          ? 'Cancelling...'
                          : 'Cancelando...'
                        : isEn
                          ? 'Cancel booking'
                          : 'Cancelar reserva'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl p-12 text-center space-y-3">
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">
              {isEn ? 'You have no active bookings right now.' : 'No tienes reservas activas por el momento.'}
            </p>
            <Link
              href={isEn ? '/en' : '/'}
              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 underline"
            >
              {isEn ? 'Explore available stays' : 'Explorar alojamientos disponibles'}{' '}
              <ChevronRightIcon className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </div>

      {/* Historial o Canceladas */}
      {cancelledBookings.length > 0 && (
        <div className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-700 dark:text-slate-200">
            {isEn ? 'Cancelled Bookings' : 'Reservas Canceladas'}
          </h3>
          <div className="grid grid-cols-1 gap-3">
            {cancelledBookings.map((b) => (
              <div key={b.id} className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 flex justify-between items-center opacity-75">
                <div>
                  <div className="font-bold text-sm text-slate-700 dark:text-slate-200">{b.property_title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {formatDate(b.start_date)} {isEn ? 'to' : 'a'} {formatDate(b.end_date)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {isEn ? 'Cancelled' : 'Cancelada'}
                  </span>
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{formatPrice(b.total_price)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
