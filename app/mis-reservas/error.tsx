'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function MisReservasError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Error en /mis-reservas:', error);
  }, [error]);

  return (
    <div className="max-w-2xl mx-auto my-12 bg-rose-50 border border-rose-200 rounded-3xl p-8 text-center space-y-4 shadow-sm">
      <h2 className="text-xl font-extrabold text-slate-800">Ocurrió un error al cargar tus reservas</h2>
      <p className="text-sm text-slate-600 leading-relaxed">
        No pudimos mostrar tu historial de reservas en este momento. Puedes intentar recargar la vista o volver al inicio.
      </p>
      <div className="pt-2 flex justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors"
        >
          Intentar de nuevo
        </button>
        <Link
          href="/"
          className="px-5 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-colors"
        >
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
