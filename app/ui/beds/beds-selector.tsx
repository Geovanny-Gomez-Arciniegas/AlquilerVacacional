'use client';

import { BED_GROUPS, BEDS_CATALOG, getTotalBedsCount } from '@/app/lib/beds';
import { useCurrency } from '@/app/ui/currency-context';
import BedIcon from './bed-icon';

interface BedsSelectorProps {
  value: Record<string, number>;
  onChange: (next: Record<string, number>) => void;
}

export default function BedsSelector({ value, onChange }: BedsSelectorProps) {
  const { locale } = useCurrency();
  const isEn = locale === 'en';
  const totalBeds = getTotalBedsCount(value);

  const updateCount = (id: string, delta: number) => {
    const current = Math.max(0, Math.floor(Number(value[id]) || 0));
    const nextVal = Math.max(0, Math.min(50, current + delta));
    const next = { ...value };
    if (nextVal === 0) {
      delete next[id];
    } else {
      next[id] = nextVal;
    }
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
            {isEn ? 'Bed distribution (optional)' : 'Distribución de camas (opcional)'}
          </span>
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Only bed types set to 1 or more will appear on the public listing.'
              : 'Solo las opciones con 1 o más aparecerán en el anuncio público.'}
          </span>
        </div>
        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
          {totalBeds}{' '}
          {isEn
            ? totalBeds === 1
              ? 'bed configured'
              : 'beds configured'
            : totalBeds === 1
              ? 'cama configurada'
              : 'camas configuradas'}
        </span>
      </div>

      <div className="space-y-4">
        {BED_GROUPS.map((group) => {
          const items = BEDS_CATALOG.filter((b) => b.group === group.id);
          return (
            <div key={group.id} className="space-y-2">
              <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                {isEn ? group.titleEn : group.titleEs}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {items.map((item) => {
                  const count = Math.max(0, Math.floor(Number(value[item.id]) || 0));
                  const isActive = count >= 1;
                  const itemLabel = isEn ? item.singularEn : item.singularEs;
                  const itemDetail = isEn ? item.detailEn : item.detailEs;
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-colors ${
                        isActive
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700'
                          : 'bg-slate-50/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <BedIcon
                          kind={item.iconKind}
                          className={`w-4 h-4 shrink-0 ${
                            isActive
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {itemLabel}
                          </p>
                          {itemDetail && (
                            <p className="text-[10px] text-slate-400 truncate">
                              {itemDetail}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateCount(item.id, -1)}
                          disabled={count <= 0}
                          aria-label={isEn ? `Decrease ${itemLabel}` : `Disminuir ${itemLabel}`}
                          className="w-6 h-6 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed"
                        >
                          -
                        </button>
                        <span className="w-5 text-center text-xs font-extrabold text-slate-800 dark:text-slate-100">
                          {count}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCount(item.id, 1)}
                          aria-label={isEn ? `Increase ${itemLabel}` : `Aumentar ${itemLabel}`}
                          className="w-6 h-6 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
