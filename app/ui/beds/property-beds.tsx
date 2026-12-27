'use client';

import { getActiveBedItems } from '@/app/lib/beds';
import type { Locale } from '@/app/lib/i18n';
import BedIcon from './bed-icon';

interface PropertyBedsProps {
  bedsConfig?: Record<string, number> | null;
  locale: Locale;
}

export default function PropertyBeds({ bedsConfig, locale }: PropertyBedsProps) {
  const items = getActiveBedItems(bedsConfig, locale);
  if (items.length === 0) return null;

  const isEn = locale === 'en';

  return (
    <div className="space-y-4 pb-8 border-b border-slate-100 dark:border-slate-800">
      <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
        {isEn ? "Where you'll sleep" : '¿Dónde vas a dormir?'}
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-start gap-3.5 p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80"
          >
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-800 dark:text-emerald-400 shrink-0">
              <BedIcon kind={item.iconKind} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                {item.label}
              </p>
              {item.detail && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                  {item.detail}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
