'use client';

import { useState, useEffect, useMemo, useTransition } from 'react';
import {
  XMarkIcon,
  CalendarDaysIcon,
  AdjustmentsHorizontalIcon,
  SparklesIcon,
  TrashIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import EcoCalendar from '@/app/ui/eco-calendar';
import type { PropertyPricingBundle } from '@/app/lib/data';
import {
  COLOMBIA_SEASON_PRESETS,
  PropertyPricingInput,
} from '@/app/lib/pricing-engine';
import {
  updatePropertyPricingConfig,
  upsertCalendarDateRange,
  createPricingRule,
  togglePricingRule,
  deletePricingRule,
} from '@/app/lib/actions';
import { formatDateSpanish, getLocalTodayDateString } from '@/app/lib/utils';
import {
  CalendarDayStatus,
  PricingAdjustmentType,
  PricingRuleType,
} from '@/app/lib/definitions';

interface PricingManagerModalProps {
  propertyId: string;
  propertyTitle: string;
  isOpen: boolean;
  onClose: () => void;
}

export default function PricingManagerModal({
  propertyId,
  propertyTitle,
  isOpen,
  onClose,
}: PricingManagerModalProps) {
  const [activeTab, setActiveTab] = useState<'calendar' | 'base' | 'rules'>('calendar');
  const [bundle, setBundle] = useState<PropertyPricingBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Estado del rango seleccionado en el calendario
  const todayStr = getLocalTodayDateString();
  const [rangeStart, setRangeStart] = useState(todayStr);
  const [rangeEnd, setRangeEnd] = useState(todayStr);
  const [dayStatus, setDayStatus] = useState<CalendarDayStatus>('available');
  const [customPriceInput, setCustomPriceInput] = useState('');
  const [minStayInput, setMinStayInput] = useState('');
  const [noteInput, setNoteInput] = useState('');

  // Estado de configuración base y guardrails
  const [basePrice, setBasePrice] = useState('');
  const [weekendPrice, setWeekendPrice] = useState('');
  const [minPriceFloor, setMinPriceFloor] = useState('');
  const [maxPriceCeiling, setMaxPriceCeiling] = useState('');
  const [minNightsDefault, setMinNightsDefault] = useState('1');

  // Estado para nueva regla personalizada
  const [ruleName, setRuleName] = useState('');
  const [ruleType, setRuleType] = useState<PricingRuleType>('SEASONAL');
  const [ruleAdjType, setRuleAdjType] = useState<PricingAdjustmentType>('PERCENTAGE');
  const [ruleAdjValue, setRuleAdjValue] = useState('20');
  const [ruleStartDate, setRuleStartDate] = useState('');
  const [ruleEndDate, setRuleEndDate] = useState('');
  const [ruleMinNights, setRuleMinNights] = useState('4');
  const [ruleDaysBefore, setRuleDaysBefore] = useState('4');

  const loadBundle = async () => {
    setLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/properties/${propertyId}/calendar`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('No se pudo cargar el calendario.');
      const data: PropertyPricingBundle = await res.json();
      setBundle(data);
      setBasePrice(String(Math.round(data.basePrice || 0)));
      setWeekendPrice(data.weekendPrice ? String(Math.round(data.weekendPrice)) : '');
      setMinPriceFloor(data.minPriceFloor ? String(Math.round(data.minPriceFloor)) : '');
      setMaxPriceCeiling(data.maxPriceCeiling ? String(Math.round(data.maxPriceCeiling)) : '');
      setMinNightsDefault(String(data.minNightsDefault || 1));
    } catch (err: any) {
      setStatusMessage({ type: 'err', text: err?.message || 'Error al cargar datos.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && propertyId) {
      loadBundle();
    }
  }, [isOpen, propertyId]);

  const pricingConfig: PropertyPricingInput = useMemo(
    () => ({
      basePrice: bundle?.basePrice ?? 100000,
      weekendPrice: bundle?.weekendPrice ?? null,
      minPriceFloor: bundle?.minPriceFloor ?? null,
      maxPriceCeiling: bundle?.maxPriceCeiling ?? null,
      minNightsDefault: bundle?.minNightsDefault ?? 1,
      overrides: bundle?.overrides ?? [],
      rules: bundle?.rules ?? [],
      bookedRanges: bundle?.bookedRanges ?? [],
    }),
    [bundle]
  );

  if (!isOpen) return null;

  const sanitizePositiveDigits = (val: string) => val.replace(/\D/g, '').replace(/^0+/, '');

  const handleSaveCalendarRange = (clearOverrides = false) => {
    if (!rangeStart || !rangeEnd) return;
    setStatusMessage(null);

    startTransition(async () => {
      try {
        await upsertCalendarDateRange(propertyId, {
          startDate: rangeStart,
          endDate: rangeEnd,
          status: dayStatus,
          customPrice: customPriceInput ? Number(customPriceInput) : null,
          minStay: minStayInput ? Number(minStayInput) : null,
          note: noteInput,
          clearOverrides,
        });
        await loadBundle();
        setStatusMessage({
          type: 'ok',
          text: clearOverrides
            ? 'Excepciones eliminadas: las fechas vuelven a sus reglas automáticas.'
            : 'Tarifas y disponibilidad actualizadas en el calendario.',
        });
      } catch (err: any) {
        setStatusMessage({ type: 'err', text: err?.message || 'No se pudo actualizar el rango.' });
      }
    });
  };

  const handleSaveBaseConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    startTransition(async () => {
      try {
        await updatePropertyPricingConfig(propertyId, {
          basePrice: Math.max(1, Number(basePrice) || 1),
          weekendPrice: weekendPrice ? Number(weekendPrice) : null,
          minPriceFloor: minPriceFloor ? Number(minPriceFloor) : null,
          maxPriceCeiling: maxPriceCeiling ? Number(maxPriceCeiling) : null,
          minNightsDefault: Math.max(1, Number(minNightsDefault) || 1),
        });
        await loadBundle();
        setStatusMessage({
          type: 'ok',
          text: 'Configuración base y límites de protección guardados.',
        });
      } catch (err: any) {
        setStatusMessage({ type: 'err', text: err?.message || 'Error al guardar configuración.' });
      }
    });
  };

  const handleApplyPreset = (preset: (typeof COLOMBIA_SEASON_PRESETS)[number]) => {
    setStatusMessage(null);
    startTransition(async () => {
      try {
        await createPricingRule(propertyId, {
          name: preset.name,
          rule_type: preset.rule_type,
          adjustment_type: preset.adjustment_type,
          adjustment_value: preset.adjustment_value,
          start_date: 'start_date' in preset ? preset.start_date : null,
          end_date: 'end_date' in preset ? preset.end_date : null,
          conditions: preset.conditions,
          priority: preset.rule_type === 'SEASONAL' ? 20 : 10,
        });
        await loadBundle();
        setStatusMessage({ type: 'ok', text: `Regla "${preset.name}" activada.` });
      } catch (err: any) {
        setStatusMessage({ type: 'err', text: err?.message || 'No se pudo activar la regla.' });
      }
    });
  };

  const handleCreateCustomRule = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    const conditions =
      ruleType === 'LONG_STAY'
        ? { minNights: Math.max(2, Number(ruleMinNights) || 3) }
        : ruleType === 'LAST_MINUTE'
          ? { daysBeforeCheckIn: Math.max(1, Number(ruleDaysBefore) || 4) }
          : ruleType === 'EARLY_BIRD'
            ? { minDaysBeforeCheckIn: 30 }
            : ruleType === 'WEEKEND'
              ? { daysOfWeek: [5, 6] }
              : {};

    startTransition(async () => {
      try {
        await createPricingRule(propertyId, {
          name: ruleName,
          rule_type: ruleType,
          adjustment_type: ruleAdjType,
          adjustment_value: Number(ruleAdjValue) || 0,
          start_date: ruleType === 'SEASONAL' ? ruleStartDate || null : null,
          end_date: ruleType === 'SEASONAL' ? ruleEndDate || null : null,
          conditions,
          priority: ruleType === 'SEASONAL' ? 25 : 15,
        });
        setRuleName('');
        await loadBundle();
        setStatusMessage({ type: 'ok', text: 'Regla dinámica creada correctamente.' });
      } catch (err: any) {
        setStatusMessage({ type: 'err', text: err?.message || 'No se pudo crear la regla.' });
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4">
      <div className="bg-white rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-100">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center gap-4">
          <div className="min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400">
              Motor de Precios Dinámicos
            </span>
            <h3 className="text-base font-extrabold truncate">{propertyTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Pestañas */}
        <div className="flex border-b border-slate-100 bg-slate-50 px-4 pt-2 gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'calendar'
                ? 'bg-white text-emerald-700 border-t border-x border-slate-200 -mb-px'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <CalendarDaysIcon className="w-4 h-4" />
            Calendario por Fecha
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('base')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'base'
                ? 'bg-white text-emerald-700 border-t border-x border-slate-200 -mb-px'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <ShieldCheckIcon className="w-4 h-4" />
            Base y Protección
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rules')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'rules'
                ? 'bg-white text-emerald-700 border-t border-x border-slate-200 -mb-px'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <SparklesIcon className="w-4 h-4" />
            Reglas y Temporadas
          </button>
        </div>

        {/* Contenido */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-5 flex-1">
          {statusMessage && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold border ${
                statusMessage.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {loading && !bundle ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Cargando calendario de tarifas...
            </div>
          ) : activeTab === 'calendar' ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-7">
                <EcoCalendar
                  pricingConfig={pricingConfig}
                  startDate={rangeStart}
                  endDate={rangeEnd}
                  onRangeChange={(s, e) => {
                    setRangeStart(s);
                    setRangeEnd(e);
                  }}
                  mode="host"
                />
              </div>

              <div className="md:col-span-5 bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-3.5">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                    Rango seleccionado
                  </span>
                  <p className="text-xs font-bold text-slate-800 mt-0.5">
                    {formatDateSpanish(rangeStart)}
                    {rangeEnd && rangeEnd !== rangeStart ? ` → ${formatDateSpanish(rangeEnd)}` : ''}
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Disponibilidad
                  </label>
                  <select
                    value={dayStatus}
                    onChange={(e) => setDayStatus(e.target.value as CalendarDayStatus)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="available">Disponible</option>
                    <option value="blocked">Bloqueado (No disponible)</option>
                  </select>
                </div>

                {dayStatus === 'available' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Precio manual por noche (COP)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={customPriceInput}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => setCustomPriceInput(sanitizePositiveDigits(e.target.value))}
                        placeholder={`Ej. ${Math.round((bundle?.basePrice || 250000) * 1.2)}`}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">
                        Déjalo vacío para usar las reglas automáticas.
                      </p>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Estadía mínima (noches)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={minStayInput}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => setMinStayInput(sanitizePositiveDigits(e.target.value))}
                        placeholder="Ej. 2"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Etiqueta / Nota (visible en detalle)
                  </label>
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Ej. Puente Festivo, Fiestas del Mar..."
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSaveCalendarRange(false)}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-extrabold transition-colors"
                  >
                    {isPending ? 'Guardando...' : 'Aplicar a fechas seleccionadas'}
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSaveCalendarRange(true)}
                    className="w-full py-2 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-xl text-[11px] font-bold transition-colors"
                  >
                    Restaurar tarifa automática
                  </button>
                </div>
              </div>
            </div>
          ) : activeTab === 'base' ? (
            <form onSubmit={handleSaveBaseConfig} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 text-xs text-emerald-900">
                <strong>Protección de rentabilidad (Guardrails):</strong> aunque actives descuentos por estadía larga o último minuto, el sistema <strong>nunca</strong> cobrará por debajo de tu piso mínimo.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Precio base entre semana (COP) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={basePrice}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setBasePrice(sanitizePositiveDigits(e.target.value))}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Precio fin de semana Vie–Sáb (COP)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={weekendPrice}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setWeekendPrice(sanitizePositiveDigits(e.target.value))}
                    placeholder="Opcional (usa base si está vacío)"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Piso mínimo de protección (COP)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={minPriceFloor}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setMinPriceFloor(sanitizePositiveDigits(e.target.value))}
                    placeholder="Ej. 180000"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Techo máximo (COP)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={maxPriceCeiling}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setMaxPriceCeiling(sanitizePositiveDigits(e.target.value))}
                    placeholder="Opcional"
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Estadía mínima general (noches)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={minNightsDefault}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setMinNightsDefault(sanitizePositiveDigits(e.target.value))}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold shadow-sm"
                >
                  {isPending ? 'Guardando...' : 'Guardar configuración'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              {/* Presets de 1 clic para Colombia / Santa Marta */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Plantillas recomendadas (Colombia / Santa Marta)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {COLOMBIA_SEASON_PRESETS.map((preset) => (
                    <div
                      key={preset.id}
                      className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-800">{preset.name}</div>
                        <div className="text-[11px] text-slate-500">{preset.description}</div>
                      </div>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleApplyPreset(preset)}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-[11px] font-bold shrink-0 transition-colors"
                      >
                        + Activar
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Reglas actuales del alojamiento */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Reglas configuradas ({bundle?.rules.length || 0})
                </h4>
                {bundle && bundle.rules.length > 0 ? (
                  <div className="space-y-2">
                    {bundle.rules.map((rule) => (
                      <div
                        key={rule.id}
                        className="p-3 rounded-2xl border border-slate-200 bg-white flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-800 truncate">
                              {rule.name}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                              {rule.rule_type}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Ajuste:{' '}
                            <strong>
                              {rule.adjustment_type === 'PERCENTAGE'
                                ? `${rule.adjustment_value > 0 ? '+' : ''}${rule.adjustment_value}%`
                                : `$${Math.abs(rule.adjustment_value).toLocaleString('es-CO')} COP`}
                            </strong>
                            {rule.start_date && rule.end_date
                              ? ` · ${formatDateSpanish(rule.start_date)} al ${formatDateSpanish(rule.end_date)}`
                              : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                await togglePricingRule(propertyId, rule.id, !rule.is_active);
                                await loadBundle();
                              })
                            }
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition-colors ${
                              rule.is_active
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : 'bg-slate-100 border-slate-200 text-slate-500'
                            }`}
                          >
                            {rule.is_active ? 'Activa' : 'Pausada'}
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                await deletePricingRule(propertyId, rule.id);
                                await loadBundle();
                              })
                            }
                            aria-label="Eliminar regla"
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">
                    Aún no tienes reglas dinámicas activas. Usa una plantilla arriba o crea una abajo.
                  </p>
                )}
              </div>

              {/* Crear regla personalizada */}
              <form
                onSubmit={handleCreateCustomRule}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3"
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                  <AdjustmentsHorizontalIcon className="w-4 h-4 text-emerald-600" />
                  Crear regla personalizada
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    placeholder="Nombre (ej. Fiestas del Mar)"
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                  <select
                    value={ruleType}
                    onChange={(e) => setRuleType(e.target.value as PricingRuleType)}
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="SEASONAL">Temporada / Evento</option>
                    <option value="WEEKEND">Fin de semana (Vie–Sáb)</option>
                    <option value="LONG_STAY">Descuento estadía larga</option>
                    <option value="LAST_MINUTE">Oferta último minuto</option>
                    <option value="EARLY_BIRD">Reserva anticipada (30+ días)</option>
                  </select>

                  <select
                    value={ruleAdjType}
                    onChange={(e) => setRuleAdjType(e.target.value as PricingAdjustmentType)}
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="PERCENTAGE">Porcentaje (ej. +20 o -15)</option>
                    <option value="FIXED_AMOUNT">Monto fijo COP (+/-)</option>
                    <option value="OVERRIDE">Tarifa fija por noche (COP)</option>
                  </select>

                  <input
                    type="number"
                    required
                    value={ruleAdjValue}
                    onChange={(e) => setRuleAdjValue(e.target.value)}
                    placeholder="Valor (ej. 20 o -10)"
                    className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                  />

                  {ruleType === 'SEASONAL' && (
                    <>
                      <input
                        type="date"
                        required
                        min={todayStr}
                        value={ruleStartDate}
                        onChange={(e) => setRuleStartDate(e.target.value)}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                      />
                      <input
                        type="date"
                        required
                        min={ruleStartDate || todayStr}
                        value={ruleEndDate}
                        onChange={(e) => setRuleEndDate(e.target.value)}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                      />
                    </>
                  )}

                  {ruleType === 'LONG_STAY' && (
                    <input
                      type="number"
                      min={2}
                      value={ruleMinNights}
                      onChange={(e) => setRuleMinNights(e.target.value)}
                      placeholder="Mínimo de noches (ej. 4)"
                      className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                    />
                  )}

                  {ruleType === 'LAST_MINUTE' && (
                    <input
                      type="number"
                      min={1}
                      value={ruleDaysBefore}
                      onChange={(e) => setRuleDaysBefore(e.target.value)}
                      placeholder="Días antes de llegada (ej. 4)"
                      className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                    />
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isPending}
                    className="px-4 py-2 bg-slate-900 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-colors"
                  >
                    Guardar regla
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
