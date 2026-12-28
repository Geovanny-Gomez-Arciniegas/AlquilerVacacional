'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChatBubbleLeftRightIcon,
  XMarkIcon,
  PaperAirplaneIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import {
  GUEST_STARTER_PROMPTS,
  GUEST_STARTER_PROMPTS_EN,
} from '@/app/lib/messaging-templates';
import { useCurrency } from '@/app/ui/currency-context';
import { getLocalizedPropertyPath } from '@/app/lib/i18n';

interface ContactHostButtonProps {
  propertyId: string;
  propertyTitle: string;
  hostName: string;
  isLoggedIn: boolean;
  isOwnProperty?: boolean;
}

export default function ContactHostButton({
  propertyId,
  propertyTitle,
  hostName,
  isLoggedIn,
  isOwnProperty = false,
}: ContactHostButtonProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const { locale } = useCurrency();
  const isEn = locale === 'en';

  if (isOwnProperty) return null;

  const handleOpen = () => {
    if (!isLoggedIn) {
      router.push(
        `/login?callbackUrl=${encodeURIComponent(getLocalizedPropertyPath(propertyId, locale))}`
      );
      return;
    }
    setError('');
    setIsOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = message.trim();
    if (!clean || sending) return;

    setSending(true);
    setError('');

    try {
      const res = await fetch('/api/messages/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId,
          initialMessage: clean,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.conversationId) {
        throw new Error(
          data?.error || (isEn ? 'Could not send your message.' : 'No se pudo enviar tu mensaje.')
        );
      }

      setIsOpen(false);
      setMessage('');
      router.push(`/mensajes?c=${data.conversationId}`);
    } catch (err: any) {
      setError(
        err?.message ||
          (isEn
            ? 'Error sending message. Please try again.'
            : 'Error al enviar el mensaje. Inténtalo de nuevo.')
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-bold whitespace-nowrap shrink-0 shadow-md shadow-emerald-600/20 hover:shadow-lg hover:shadow-emerald-600/30 ring-1 ring-emerald-500/20 transition-all cursor-pointer"
      >
        <ChatBubbleLeftRightIcon className="w-4 h-4 shrink-0 stroke-[2.2]" />
        <span>{isEn ? 'Contact host' : 'Contactar al anfitrión'}</span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEn ? `Send message to ${hostName}` : `Enviar mensaje a ${hostName}`}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-sm p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-700">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400">
                  {isEn ? 'Direct Message' : 'Mensaje Directo'}
                </span>
                <h3 className="text-base font-extrabold truncate">
                  {isEn ? `Message ${hostName}` : `Escribir a ${hostName}`}
                </h3>
                <p className="text-[11px] text-slate-300 truncate">{propertyTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label={isEn ? 'Close' : 'Cerrar'}
                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 flex items-start gap-2.5 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                <ShieldCheckIcon className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>
                  {isEn
                    ? 'To protect guests and hosts, keep your inquiries and bookings on EcoBooking. Phone numbers, emails, and external links are enabled once your booking is confirmed.'
                    : 'Para proteger a huéspedes y anfitriones, realiza tus consultas y reservas dentro de EcoBooking. Teléfonos, correos y enlaces externos se habilitan al confirmar la reserva.'}
                </span>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {isEn ? 'Suggested questions (click to use):' : 'Preguntas sugeridas (clic para usar):'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(isEn ? GUEST_STARTER_PROMPTS_EN : GUEST_STARTER_PROMPTS).map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setMessage(q)}
                      className="text-left px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  {isEn ? `Your message for ${hostName} *` : `Tu mensaje para ${hostName} *`}
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={2000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Share your approximate dates, number of guests, or any question about the stay...'
                      : 'Cuéntale tus fechas aproximadas, número de personas o cualquier pregunta sobre el alojamiento...'
                  }
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs sm:text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 text-xs font-semibold text-rose-700 dark:text-rose-200">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  {isEn ? 'Cancel' : 'Cancelar'}
                </button>
                <button
                  type="submit"
                  disabled={sending || !message.trim()}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  <PaperAirplaneIcon className="w-4 h-4" />
                  <span>
                    {sending
                      ? isEn
                        ? 'Sending...'
                        : 'Enviando...'
                      : isEn
                        ? 'Send message'
                        : 'Enviar mensaje'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
