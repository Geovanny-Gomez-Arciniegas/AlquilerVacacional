'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ReviewWithGuest } from '@/app/lib/definitions';
import type { ReviewEligibility } from '@/app/lib/data';
import type { Locale } from '@/app/lib/i18n';
import { createReview } from '@/app/lib/actions';
import { StarIcon, ShieldCheckIcon } from '@heroicons/react/24/solid';
import { StarIcon as StarOutlineIcon, LockClosedIcon } from '@heroicons/react/24/outline';

interface ReviewsSectionProps {
  propertyId: string;
  reviews: ReviewWithGuest[];
  currentRating: number;
  eligibility: ReviewEligibility;
  locale: Locale;
}

export default function ReviewsSection({
  propertyId,
  reviews,
  currentRating,
  eligibility,
  locale,
}: ReviewsSectionProps) {
  const isEn = locale === 'en';
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const formData = new FormData();
      formData.append('propertyId', propertyId);
      formData.append('rating', rating.toString());
      formData.append('comment', comment);

      const res = await createReview(formData);
      setIsSubmitting(false);

      if (!res?.ok) {
        setErrorMsg(
          res?.error ||
            (isEn
              ? 'Could not publish your review.'
              : 'No se pudo publicar tu reseña.')
        );
        return;
      }

      setComment('');
      setSubmitted(true);
      setTimeout(() => setSubmitted(false), 5000);
    } catch (err) {
      console.error(err);
      setErrorMsg(
        isEn
          ? 'An error occurred while publishing your review.'
          : 'Ocurrió un error al publicar tu reseña.'
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 pt-8 border-t border-slate-200 dark:border-slate-800">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <StarIcon className="w-6 h-6 text-amber-500" />
            <span>
              {currentRating ? Number(currentRating).toFixed(1) : isEn ? 'New' : 'Nuevo'}
            </span>
            <span className="text-slate-400 font-normal text-base">
              ({reviews.length}{' '}
              {isEn
                ? reviews.length === 1
                  ? 'review'
                  : 'reviews'
                : reviews.length === 1
                  ? 'reseña'
                  : 'reseñas'}
              )
            </span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isEn
              ? 'Verified ratings from guests who completed a stay.'
              : 'Calificaciones verificadas de huéspedes con estadía completada.'}
          </p>
        </div>
      </div>

      {/* Formulario o Aviso de Reseña Verificada */}
      {eligibility.canReview ? (
        <form onSubmit={handleSubmit} className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-6 rounded-3xl space-y-4 shadow-sm">
          <div className="flex items-center gap-2">
            <ShieldCheckIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm">
              {isEn ? 'Leave a review for your stay' : 'Deja tu opinión sobre tu estadía'}
            </h4>
          </div>

          {submitted && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 rounded-xl text-emerald-800 dark:text-emerald-200 text-xs font-semibold animate-in fade-in">
              {isEn
                ? 'Thank you for your review! Your feedback helps the EcoBooking community.'
                : '¡Gracias por tu reseña! Tu opinión ayuda a mantener la comunidad confiable de EcoBooking.'}
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 rounded-xl text-rose-800 dark:text-rose-200 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          {/* Selección de Estrellas */}
          <div className="flex items-center gap-1">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 mr-2">
              {isEn ? 'Your rating:' : 'Tu calificación:'}
            </span>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(0)}
                className="p-1 focus:outline-none transition-transform hover:scale-110"
              >
                {star <= (hoverRating || rating) ? (
                  <StarIcon className="w-6 h-6 text-amber-500" />
                ) : (
                  <StarOutlineIcon className="w-6 h-6 text-slate-300 dark:text-slate-600" />
                )}
              </button>
            ))}
          </div>

          {/* Comentario */}
          <div>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                isEn
                  ? 'How was your stay? Share the highlights of this property...'
                  : '¿Qué te pareció la estadía? Comparte los puntos fuertes del alojamiento...'
              }
              className="w-full p-3 bg-white dark:bg-slate-900/80 border border-slate-300 dark:border-slate-700 rounded-2xl text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:outline-none resize-none"
              required
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !comment.trim()}
            className="px-6 py-2.5 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white rounded-xl font-bold text-xs shadow-sm transition-all"
          >
            {isSubmitting
              ? isEn
                ? 'Publishing...'
                : 'Publicando...'
              : isEn
                ? 'Publish review'
                : 'Publicar reseña'}
          </button>
        </form>
      ) : (
        <div className="bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 p-5 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-2xl bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
              <LockClosedIcon className="w-4 h-4" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {eligibility.reason === 'already_reviewed'
                  ? isEn
                    ? 'You already reviewed this stay'
                    : 'Ya calificaste tu estadía'
                  : eligibility.reason === 'stay_not_finished'
                    ? isEn
                      ? 'Review available after check-out'
                      : 'Reseña disponible al finalizar tu estadía'
                    : isEn
                      ? 'Verified guest reviews only'
                      : 'Reseñas exclusivas para huéspedes verificados'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {eligibility.reason === 'not_logged_in'
                  ? isEn
                    ? 'Sign in with the account you used to book to leave a review after your stay.'
                    : 'Inicia sesión con la cuenta con la que reservaste para publicar una reseña al finalizar tu estadía.'
                  : eligibility.reason === 'stay_not_finished'
                    ? isEn
                      ? 'You have a confirmed booking here. You can publish your review once your check-out date passes.'
                      : 'Tienes una reserva confirmada aquí. Podrás dejar tu reseña una vez pase tu fecha de check-out.'
                    : eligibility.reason === 'already_reviewed'
                      ? isEn
                        ? 'Thank you for sharing your verified review for this property.'
                        : 'Gracias por compartir tu opinión verificada sobre este alojamiento.'
                      : isEn
                        ? 'Only guests with a confirmed and completed stay at this property can leave a review.'
                        : 'Solo los usuarios que hayan completado una reserva confirmada en este alojamiento pueden escribir una reseña.'}
              </p>
            </div>
          </div>

          {eligibility.reason === 'not_logged_in' && (
            <Link
              href="/login"
              className="px-4 py-2 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white rounded-xl font-bold text-xs whitespace-nowrap shrink-0 text-center transition-colors"
            >
              {isEn ? 'Sign in' : 'Iniciar sesión'}
            </Link>
          )}
        </div>
      )}

      {/* Lista de Reseñas */}
      {reviews.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {reviews.map((rev) => (
            <div key={rev.id} className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/80 p-5 rounded-2xl space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-emerald-100 dark:bg-emerald-950/70 rounded-full flex items-center justify-center text-emerald-700 dark:text-emerald-300 font-bold text-xs">
                    {rev.guest_name ? rev.guest_name.charAt(0).toUpperCase() : 'H'}
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-slate-800 dark:text-slate-100">
                      {rev.guest_name || (isEn ? 'Guest' : 'Huésped')}
                    </h5>
                    <p className="text-[10px] text-slate-400">
                      {new Date(rev.created_at).toLocaleDateString(isEn ? 'en-US' : 'es-ES', {
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <StarIcon
                      key={i}
                      className={`w-3.5 h-3.5 ${i < rev.rating ? 'text-amber-500' : 'text-slate-200 dark:text-slate-600'}`}
                    />
                  ))}
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed italic">
                &ldquo;{rev.comment}&rdquo;
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700 rounded-2xl p-8 text-center text-slate-400 text-xs">
          {isEn
            ? 'There are no reviews for this property yet.'
            : 'Aún no hay reseñas registradas para este alojamiento.'}
        </div>
      )}
    </div>
  );
}
