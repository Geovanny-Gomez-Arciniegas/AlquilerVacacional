'use client';

import { useState, useMemo } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import {
  buildMonthCalendarDays,
  PropertyPricingInput,
} from '@/app/lib/pricing-engine';
import { NightlyRateBreakdown } from '@/app/lib/definitions';
import { getLocalTodayDateString } from '@/app/lib/utils';
import { useCurrency } from '@/app/ui/currency-context';

const MONTH_NAMES_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAYS_ES = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];
const WEEKDAYS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function formatShortPrice(price: number): string {
  if (price >= 1000000) {
    const m = price / 1000000;
    return `$${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (price >= 1000) {
    return `$${Math.round(price / 1000)}k`;
  }
  return `$${price}`;
}

interface EcoCalendarProps {
  pricingConfig: PropertyPricingInput;
  startDate: string;
  endDate: string;
  onRangeChange: (start: string, end: string) => void;
  mode?: 'guest' | 'host';
  compact?: boolean;
  numberOfMonths?: 1 | 2;
  showDailyPrices?: boolean;
  borderless?: boolean;
}

export default function EcoCalendar({
  pricingConfig,
  startDate,
  endDate,
  onRangeChange,
  mode = 'guest',
  compact = false,
  numberOfMonths = 1,
  showDailyPrices,
  borderless = false,
}: EcoCalendarProps) {
  const todayStr = getLocalTodayDateString();
  const { locale } = useCurrency();
  const isEn = locale === 'en';
  const monthNames = isEn ? MONTH_NAMES_EN : MONTH_NAMES_ES;
  const weekdays = isEn ? WEEKDAYS_EN : WEEKDAYS_ES;

  // Por defecto, en vista huésped ocultamos precios debajo del día para máxima limpieza y claridad
  const shouldShowDailyPrices = showDailyPrices ?? mode === 'host';

  const initialDate = useMemo(() => {
    if (startDate && startDate.includes('-')) {
      const [y, m] = startDate.split('-').map(Number);
      if (y && m) return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [startDate]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);
  // Si el usuario ya seleccionó check-in y está eligiendo check-out
  const [selectingEnd, setSelectingEnd] = useState(Boolean(startDate && !endDate));
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const secondMonthInfo = useMemo(() => {
    if (viewMonth === 11) {
      return { year: viewYear + 1, month: 0 };
    }
    return { year: viewYear, month: viewMonth + 1 };
  }, [viewYear, viewMonth]);

  const firstMonthDays = useMemo(
    () => buildMonthCalendarDays(viewYear, viewMonth, todayStr, pricingConfig),
    [viewYear, viewMonth, todayStr, pricingConfig]
  );

  const secondMonthDays = useMemo(
    () =>
      numberOfMonths === 2
        ? buildMonthCalendarDays(
            secondMonthInfo.year,
            secondMonthInfo.month,
            todayStr,
            pricingConfig
          )
        : [],
    [numberOfMonths, secondMonthInfo.year, secondMonthInfo.month, todayStr, pricingConfig]
  );

  const firstMonthOffset = useMemo(
    () => new Date(viewYear, viewMonth, 1).getDay(),
    [viewYear, viewMonth]
  );

  const secondMonthOffset = useMemo(
    () =>
      numberOfMonths === 2
        ? new Date(secondMonthInfo.year, secondMonthInfo.month, 1).getDay()
        : 0,
    [numberOfMonths, secondMonthInfo.year, secondMonthInfo.month]
  );

  const todayDateObj = useMemo(() => {
    const [y, m] = todayStr.split('-').map(Number);
    return { year: y, month: m - 1 };
  }, [todayStr]);

  const canGoPrev =
    mode === 'host' ||
    viewYear > todayDateObj.year ||
    (viewYear === todayDateObj.year && viewMonth > todayDateObj.month);

  const handlePrevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const hasUnavailableNightBetween = (fromDate: string, toDate: string): boolean => {
    const [y1, m1, d1] = fromDate.split('-').map(Number);
    const [y2, m2, d2] = toDate.split('-').map(Number);
    const cur = new Date(y1, m1 - 1, d1);
    const end = new Date(y2, m2 - 1, d2);

    while (cur < end) {
      const ds = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(
        cur.getDate()
      ).padStart(2, '0')}`;
      const isBooked = (pricingConfig.bookedRanges || []).some(
        (r) => ds >= r.start_date && ds < r.end_date
      );
      const override = (pricingConfig.overrides || []).find((o) => o.calendar_date === ds);
      if (isBooked || override?.status === 'blocked' || override?.status === 'hold') {
        return true;
      }
      cur.setDate(cur.getDate() + 1);
    }
    return false;
  };

  const handleDayClick = (dateStr: string, isAvailable: boolean, unavailableReason?: string) => {
    if (mode === 'host') {
      if (dateStr < todayStr) return;

      if (!selectingEnd || !startDate || dateStr < startDate) {
        onRangeChange(dateStr, dateStr);
        setSelectingEnd(true);
      } else {
        onRangeChange(startDate, dateStr);
        setSelectingEnd(false);
      }
      return;
    }

    // Modo huésped:
    if (dateStr < todayStr) return;

    if (selectingEnd && startDate && dateStr > startDate) {
      if (!hasUnavailableNightBetween(startDate, dateStr)) {
        onRangeChange(startDate, dateStr);
        setSelectingEnd(false);
        setHoveredDate(null);
        return;
      }
      if (isAvailable) {
        onRangeChange(dateStr, '');
        setSelectingEnd(true);
        setHoveredDate(null);
      }
      return;
    }

    if (!isAvailable || unavailableReason) return;
    onRangeChange(dateStr, '');
    setSelectingEnd(true);
    setHoveredDate(null);
  };

  const overrideMap = useMemo(() => {
    const map = new Map<string, boolean>();
    (pricingConfig.overrides || []).forEach((o) => {
      if (o.custom_price && o.custom_price > 0) {
        map.set(o.calendar_date, true);
      }
    });
    return map;
  }, [pricingConfig.overrides]);

  const helperSubtitle =
    mode === 'host'
      ? selectingEnd
        ? isEn
          ? 'Tap the end date of the range'
          : 'Toca la fecha final del rango'
        : isEn
          ? 'Tap a day or select a range'
          : 'Toca un día o selecciona un rango'
      : selectingEnd && startDate && !endDate
        ? isEn
          ? 'Step 2: Click your check-out date'
          : 'Paso 2: Haz clic en tu fecha de salida (Check-out)'
        : isEn
          ? 'Step 1: Click your check-in date'
          : 'Paso 1: Haz clic en tu fecha de llegada (Check-in)';

  const renderMonthGrid = (
    year: number,
    month: number,
    days: NightlyRateBreakdown[],
    offset: number
  ) => (
    <div className="space-y-2.5">
      {numberOfMonths === 2 && (
        <div className="text-center pb-1">
          <h4 className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
            {monthNames[month]} {year}
          </h4>
        </div>
      )}

      {/* Días de la semana */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdays.map((wd) => (
          <div key={wd} className="text-[11px] font-bold uppercase text-slate-400 py-1">
            {wd}
          </div>
        ))}
      </div>

      {/* Cuadrícula de días */}
      <div
        className="grid grid-cols-7 gap-1.5"
        onMouseLeave={() => setHoveredDate(null)}
      >
        {Array.from({ length: offset }).map((_, idx) => (
          <div key={`empty-${year}-${month}-${idx}`} />
        ))}

        {days.map((day) => {
          const dayNumber = Number(day.date.split('-')[2]);
          const isStart = startDate === day.date;
          const isEnd = endDate === day.date;
          const isInRange =
            Boolean(startDate && endDate) && day.date > startDate && day.date < endDate;

          const isHoverPreview =
            mode === 'guest' &&
            selectingEnd &&
            Boolean(startDate && !endDate && hoveredDate) &&
            day.date > startDate &&
            day.date <= (hoveredDate as string) &&
            !hasUnavailableNightBetween(startDate, day.date);

          const isPast = day.unavailableReason === 'past';
          const isBooked = day.unavailableReason === 'booked';
          const isBlocked =
            day.unavailableReason === 'blocked' || day.unavailableReason === 'hold';
          const hasCustomOverride = overrideMap.has(day.date);

          const isValidCheckoutBoundary =
            mode === 'guest' &&
            selectingEnd &&
            Boolean(startDate) &&
            day.date > startDate &&
            !isPast &&
            !hasUnavailableNightBetween(startDate, day.date);

          const isDisabled =
            mode === 'host'
              ? isPast
              : isPast || (!day.isAvailable && !isValidCheckoutBoundary);

          let cellClasses =
            'relative flex flex-col items-center justify-center rounded-xl transition-all border text-center ';

          if (shouldShowDailyPrices) {
            cellClasses += compact ? 'py-1.5 px-0.5 min-h-[42px] ' : 'py-2 px-1 min-h-[50px] ';
          } else {
            cellClasses += compact ? 'h-9 ' : 'h-10 sm:h-11 ';
          }

          if (isStart || isEnd) {
            cellClasses +=
              'bg-emerald-600 text-white border-emerald-600 shadow-sm font-extrabold ring-2 ring-emerald-500/30';
          } else if (isInRange || isHoverPreview) {
            cellClasses +=
              'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/70 font-bold';
          } else if (isPast) {
            cellClasses +=
              'bg-slate-50/40 dark:bg-slate-900/30 text-slate-300 dark:text-slate-600 border-transparent cursor-not-allowed';
          } else if (isBooked) {
            cellClasses +=
              mode === 'host'
                ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/60 cursor-pointer hover:border-sky-400'
                : isValidCheckoutBoundary
                  ? 'bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 border-dashed border-emerald-400 dark:border-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer'
                  : 'bg-slate-100/80 dark:bg-slate-900/60 text-slate-400 dark:text-slate-600 border-transparent line-through cursor-not-allowed';
          } else if (isBlocked) {
            cellClasses +=
              mode === 'host'
                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60 cursor-pointer hover:border-rose-400'
                : isValidCheckoutBoundary
                  ? 'bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 border-dashed border-emerald-400 dark:border-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer'
                  : 'bg-slate-100/80 dark:bg-slate-900/60 text-slate-400 dark:text-slate-600 border-transparent line-through cursor-not-allowed';
          } else if (shouldShowDailyPrices && day.tier === 'eco_savings') {
            cellClasses +=
              'bg-emerald-50/60 dark:bg-emerald-950/40 text-slate-800 dark:text-slate-100 border-emerald-200/70 dark:border-emerald-800/50 hover:border-emerald-500 cursor-pointer';
          } else if (shouldShowDailyPrices && day.tier === 'high_demand') {
            cellClasses +=
              'bg-amber-50/70 dark:bg-amber-950/40 text-slate-800 dark:text-slate-100 border-amber-200/80 dark:border-amber-800/50 hover:border-amber-500 cursor-pointer';
          } else {
            cellClasses +=
              'bg-white dark:bg-slate-900/60 text-slate-800 dark:text-slate-100 border-slate-100 dark:border-slate-700/80 hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-slate-700/80 cursor-pointer font-semibold';
          }

          const titleText = isPast
            ? isEn
              ? 'Past date'
              : 'Fecha pasada'
            : isBooked
              ? isValidCheckoutBoundary
                ? isEn
                  ? 'Available for check-out'
                  : 'Disponible para salida (Check-out)'
                : isEn
                  ? 'Booked'
                  : 'Reservado'
              : isBlocked
                ? isValidCheckoutBoundary
                  ? isEn
                    ? 'Available for check-out'
                    : 'Disponible para salida (Check-out)'
                  : isEn
                    ? 'Unavailable'
                    : 'No disponible'
                : shouldShowDailyPrices
                  ? `${day.appliedRuleLabel} · $${day.finalPrice.toLocaleString('es-CO')} COP${
                      day.minStay > 1
                        ? isEn
                          ? ` · Min. ${day.minStay} nights`
                          : ` · Mín. ${day.minStay} noches`
                        : ''
                    }`
                  : day.minStay > 1
                    ? isEn
                      ? `Available · Min. ${day.minStay} nights`
                      : `Disponible · Estadía mínima: ${day.minStay} noches`
                    : isEn
                      ? 'Available'
                      : 'Disponible';

          return (
            <button
              key={day.date}
              type="button"
              disabled={isDisabled}
              title={titleText}
              onMouseEnter={() => {
                if (!isDisabled) setHoveredDate(day.date);
              }}
              onClick={() => handleDayClick(day.date, day.isAvailable, day.unavailableReason)}
              className={cellClasses}
            >
              <span
                className={
                  shouldShowDailyPrices
                    ? 'text-[11px] leading-none font-bold'
                    : 'text-xs sm:text-sm leading-none'
                }
              >
                {dayNumber}
              </span>

              {shouldShowDailyPrices && !isPast && (
                <span
                  className={`text-[9px] leading-tight mt-0.5 font-semibold tracking-tight ${
                    isStart || isEnd
                      ? 'text-emerald-100'
                      : isBooked && mode === 'host'
                        ? 'text-sky-600 dark:text-sky-400'
                        : isBlocked && mode === 'host'
                          ? 'text-rose-500 dark:text-rose-400'
                          : !day.isAvailable
                            ? 'text-slate-300 dark:text-slate-600'
                            : day.tier === 'eco_savings'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : day.tier === 'high_demand'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isBooked && mode === 'host'
                    ? 'Res.'
                    : isBlocked && mode === 'host'
                      ? 'Bloq.'
                      : day.isAvailable || mode === 'host'
                        ? formatShortPrice(day.finalPrice)
                        : '—'}
                </span>
              )}

              {mode === 'host' && hasCustomOverride && !isStart && !isEnd && (
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-500" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      className={
        borderless
          ? 'space-y-4 select-none'
          : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 shadow-sm space-y-3 select-none'
      }
    >
      {/* Cabecera de navegación de meses */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handlePrevMonth}
          disabled={!canGoPrev}
          aria-label={isEn ? 'Previous month' : 'Mes anterior'}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <ChevronLeftIcon className="w-4 h-4" />
        </button>

        <div className="text-center">
          {numberOfMonths === 1 ? (
            <h4 className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-slate-100">
              {monthNames[viewMonth]} {viewYear}
            </h4>
          ) : (
            <h4 className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-slate-100 md:hidden">
              {monthNames[viewMonth]} {viewYear}
            </h4>
          )}
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
            {helperSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={handleNextMonth}
          aria-label={isEn ? 'Next month' : 'Mes siguiente'}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <ChevronRightIcon className="w-4 h-4" />
        </button>
      </div>

      {/* Meses (1 o 2 columnas en laptop/escritorio) */}
      {numberOfMonths === 2 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
          <div>{renderMonthGrid(viewYear, viewMonth, firstMonthDays, firstMonthOffset)}</div>
          <div className="hidden md:block">
            {renderMonthGrid(
              secondMonthInfo.year,
              secondMonthInfo.month,
              secondMonthDays,
              secondMonthOffset
            )}
          </div>
        </div>
      ) : (
        renderMonthGrid(viewYear, viewMonth, firstMonthDays, firstMonthOffset)
      )}

      {/* Leyenda limpia */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          {shouldShowDailyPrices ? (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-200 border border-emerald-400" />
                {isEn ? 'Eco-Savings' : 'Eco-Ahorro'}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-200 border border-amber-400" />
                {isEn ? 'High demand' : 'Alta demanda'}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-200 border border-slate-300" />
                {mode === 'host'
                  ? isEn
                    ? 'Blocked/Booked'
                    : 'Bloq./Res.'
                  : isEn
                    ? 'Unavailable'
                    : 'Ocupado'}
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-md bg-emerald-600 inline-block" />
                {isEn ? 'Selected dates' : 'Fechas seleccionadas'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 inline-block" />
                {isEn ? 'Available' : 'Disponible'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-md bg-slate-200 dark:bg-slate-800 inline-block" />
                {isEn ? 'Unavailable' : 'Ocupado'}
              </span>
            </>
          )}
        </div>
        {mode === 'host' && (
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {isEn ? 'Custom rate' : 'Precio manual'}
          </span>
        )}
      </div>
    </div>
  );
}
