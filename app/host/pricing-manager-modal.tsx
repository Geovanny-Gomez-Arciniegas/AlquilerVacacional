'use client';

import { useState, useEffect, useMemo, useTransition, useCallback } from 'react';
import {
  XMarkIcon,
  CalendarDaysIcon,
  AdjustmentsHorizontalIcon,
  SparklesIcon,
  TrashIcon,
  ShieldCheckIcon,
  ArrowPathIcon,
  LinkIcon,
  ClipboardDocumentIcon,
  CheckIcon,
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
  enablePropertyIcalExport,
  regeneratePropertyIcalToken,
  renameInventoryUnit,
  addExternalCalendarFeed,
  syncPropertyExternalCalendars,
  deleteExternalCalendarFeed,
} from '@/app/lib/actions';
import { formatDateToLocal, getLocalTodayDateString } from '@/app/lib/utils';
import { useCurrency } from '@/app/ui/currency-context';
import {
  CalendarDayStatus,
  ExternalCalendarPlatform,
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
  const { locale } = useCurrency();
  const isEn = locale === 'en';
  const formatDate = (dateStr: string) =>
    formatDateToLocal(dateStr, isEn ? 'en-US' : 'es-ES');

  const [activeTab, setActiveTab] = useState<'calendar' | 'base' | 'rules' | 'sync'>('calendar');
  const [bundle, setBundle] = useState<PropertyPricingBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Estado de sincronización iCal y unidad compartida
  const [unitNameInput, setUnitNameInput] = useState('');
  const [extPlatform, setExtPlatform] = useState<ExternalCalendarPlatform>('airbnb');
  const [extName, setExtName] = useState('');
  const [extUrl, setExtUrl] = useState('');
  const [copiedIcal, setCopiedIcal] = useState(false);
  const [originUrl] = useState(() =>
    typeof window !== 'undefined' ? window.location.origin : ''
  );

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
  const [cleaningFee, setCleaningFee] = useState('');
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

  const loadBundle = useCallback(async () => {
    setLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/properties/${propertyId}/calendar`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error(
          isEn ? 'Could not load pricing calendar.' : 'No se pudo cargar el calendario.'
        );
      }
      const data: PropertyPricingBundle = await res.json();
      setBundle(data);
      setBasePrice(String(Math.round(data.basePrice || 0)));
      setWeekendPrice(data.weekendPrice ? String(Math.round(data.weekendPrice)) : '');
      setCleaningFee(data.cleaningFee ? String(Math.round(data.cleaningFee)) : '');
      setMinPriceFloor(data.minPriceFloor ? String(Math.round(data.minPriceFloor)) : '');
      setMaxPriceCeiling(data.maxPriceCeiling ? String(Math.round(data.maxPriceCeiling)) : '');
      setMinNightsDefault(String(data.minNightsDefault || 1));
      setUnitNameInput(data.inventoryUnitName || propertyTitle);
    } catch (err: any) {
      setStatusMessage({
        type: 'err',
        text: err?.message || (isEn ? 'Error loading data.' : 'Error al cargar datos.'),
      });
    } finally {
      setLoading(false);
    }
  }, [propertyId, propertyTitle, isEn]);

  useEffect(() => {
    if (!isOpen || !propertyId) return;
    const timer = setTimeout(() => {
      void loadBundle();
    }, 0);
    return () => clearTimeout(timer);
  }, [isOpen, propertyId, loadBundle]);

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
            ? isEn
              ? 'Overrides cleared: dates reverted to automatic pricing rules.'
              : 'Excepciones eliminadas: las fechas vuelven a sus reglas automáticas.'
            : isEn
              ? 'Rates and availability updated on the calendar.'
              : 'Tarifas y disponibilidad actualizadas en el calendario.',
        });
      } catch (err: any) {
        setStatusMessage({
          type: 'err',
          text:
            err?.message ||
            (isEn ? 'Could not update the selected range.' : 'No se pudo actualizar el rango.'),
        });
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
          cleaningFee: cleaningFee ? Number(cleaningFee) : 0,
          minPriceFloor: minPriceFloor ? Number(minPriceFloor) : null,
          maxPriceCeiling: maxPriceCeiling ? Number(maxPriceCeiling) : null,
          minNightsDefault: Math.max(1, Number(minNightsDefault) || 1),
        });
        await loadBundle();
        setStatusMessage({
          type: 'ok',
          text: isEn
            ? 'Base configuration and price guardrails saved.'
            : 'Configuración base y límites de protección guardados.',
        });
      } catch (err: any) {
        setStatusMessage({
          type: 'err',
          text:
            err?.message ||
            (isEn ? 'Error saving configuration.' : 'Error al guardar configuración.'),
        });
      }
    });
  };

  const handleApplyPreset = (preset: (typeof COLOMBIA_SEASON_PRESETS)[number]) => {
    setStatusMessage(null);
    const displayRuleName = isEn && 'nameEn' in preset ? preset.nameEn : preset.name;
    startTransition(async () => {
      try {
        await createPricingRule(propertyId, {
          name: displayRuleName,
          rule_type: preset.rule_type,
          adjustment_type: preset.adjustment_type,
          adjustment_value: preset.adjustment_value,
          start_date: 'start_date' in preset ? preset.start_date : null,
          end_date: 'end_date' in preset ? preset.end_date : null,
          conditions: preset.conditions,
          priority: preset.rule_type === 'SEASONAL' ? 20 : 10,
        });
        await loadBundle();
        setStatusMessage({
          type: 'ok',
          text: isEn ? `Rule "${displayRuleName}" activated.` : `Regla "${displayRuleName}" activada.`,
        });
      } catch (err: any) {
        setStatusMessage({
          type: 'err',
          text: err?.message || (isEn ? 'Could not activate rule.' : 'No se pudo activar la regla.'),
        });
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
        setStatusMessage({
          type: 'ok',
          text: isEn
            ? 'Dynamic rule created successfully.'
            : 'Regla dinámica creada correctamente.',
        });
      } catch (err: any) {
        setStatusMessage({
          type: 'err',
          text: err?.message || (isEn ? 'Could not create rule.' : 'No se pudo crear la regla.'),
        });
      }
    });
  };

  const icalExportUrl =
    bundle?.icalToken && originUrl ? `${originUrl}/api/ical/${bundle.icalToken}.ics` : '';

  const handleEnableIcalExport = () => {
    setStatusMessage(null);
    startTransition(async () => {
      try {
        await enablePropertyIcalExport(propertyId);
        await loadBundle();
        setStatusMessage({
          type: 'ok',
          text: isEn
            ? 'iCal export link enabled. You can now paste it into Airbnb, Booking.com, or Vrbo.'
            : 'Enlace iCal de exportación activado. Ya puedes pegarlo en Airbnb, Booking o Vrbo.',
        });
      } catch (err: any) {
        setStatusMessage({
          type: 'err',
          text:
            err?.message ||
            (isEn ? 'Could not enable iCal link.' : 'No se pudo activar el enlace iCal.'),
        });
      }
    });
  };

  const handleCopyIcalUrl = async () => {
    if (!icalExportUrl) return;
    try {
      await navigator.clipboard.writeText(icalExportUrl);
      setCopiedIcal(true);
      setTimeout(() => setCopiedIcal(false), 2000);
    } catch {
      setStatusMessage({
        type: 'err',
        text: isEn
          ? 'Could not copy automatically; please select and copy the link manually.'
          : 'No se pudo copiar automáticamente; selecciona y copia el enlace manualmente.',
      });
    }
  };

  const handleRegenerateIcalToken = () => {
    const confirmMsg = isEn
      ? 'Regenerate iCal link? The previous link will stop working on Airbnb/Booking and you will need to paste the new one.'
      : '¿Regenerar el enlace iCal? El enlace anterior dejará de funcionar en Airbnb/Booking y deberás pegar el nuevo.';
    if (!confirm(confirmMsg)) {
      return;
    }
    setStatusMessage(null);
    startTransition(async () => {
      try {
        await regeneratePropertyIcalToken(propertyId);
        await loadBundle();
        setStatusMessage({
          type: 'ok',
          text: isEn ? 'New iCal link generated successfully.' : 'Nuevo enlace iCal generado correctamente.',
        });
      } catch (err: any) {
        setStatusMessage({
          type: 'err',
          text: err?.message || (isEn ? 'Error regenerating link.' : 'Error al regenerar el enlace.'),
        });
      }
    });
  };

  const handleRenameUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitNameInput.trim()) return;
    setStatusMessage(null);
    startTransition(async () => {
      try {
        await renameInventoryUnit(propertyId, unitNameInput);
        await loadBundle();
        setStatusMessage({
          type: 'ok',
          text: isEn
            ? 'Shared calendar name updated.'
            : 'Nombre del calendario compartido actualizado.',
        });
      } catch (err: any) {
        setStatusMessage({
          type: 'err',
          text: err?.message || (isEn ? 'Error renaming unit.' : 'Error al renombrar la unidad.'),
        });
      }
    });
  };

  const handleAddExternalCalendar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extUrl.trim()) return;
    setStatusMessage(null);
    startTransition(async () => {
      try {
        const res = await addExternalCalendarFeed(propertyId, {
          name: extName,
          platform: extPlatform,
          icalUrl: extUrl,
        });
        setExtName('');
        setExtUrl('');
        await loadBundle();
        if (res.syncResult.ok) {
          setStatusMessage({
            type: 'ok',
            text: isEn
              ? `Calendar "${res.syncResult.name}" connected: ${res.syncResult.eventsCount} bookings/blocks imported.`
              : `Calendario "${res.syncResult.name}" conectado: ${res.syncResult.eventsCount} reservas/bloqueos importados.`,
          });
        } else {
          setStatusMessage({
            type: 'err',
            text: isEn
              ? `Calendar added, but initial fetch failed: ${res.syncResult.error || 'Connection error'}`
              : `Calendario agregado, pero falló la primera lectura: ${res.syncResult.error || 'Error de conexión'}`,
          });
        }
      } catch (err: any) {
        setStatusMessage({
          type: 'err',
          text:
            err?.message ||
            (isEn ? 'Could not connect external calendar.' : 'No se pudo conectar el calendario externo.'),
        });
      }
    });
  };

  const handleManualSyncAll = () => {
    setStatusMessage(null);
    startTransition(async () => {
      try {
        const res = await syncPropertyExternalCalendars(propertyId);
        await loadBundle();
        const okCount = res.results.filter((r) => r.ok).length;
        const failCount = res.results.length - okCount;
        const totalEvents = res.results.reduce((acc, r) => acc + r.eventsCount, 0);
        if (res.results.length === 0) {
          setStatusMessage({
            type: 'ok',
            text: isEn
              ? 'No external calendars configured to sync.'
              : 'No hay calendarios externos configurados para sincronizar.',
          });
        } else if (failCount === 0) {
          setStatusMessage({
            type: 'ok',
            text: isEn
              ? `Sync complete (${okCount} calendar${okCount === 1 ? '' : 's'}, ${totalEvents} events imported).`
              : `Sincronización completada (${okCount} calendario${okCount === 1 ? '' : 's'}, ${totalEvents} eventos importados).`,
          });
        } else {
          setStatusMessage({
            type: 'err',
            text: isEn
              ? `Synced ${okCount}, failed ${failCount}. Check the list below for details.`
              : `Sincronizados ${okCount}, con error ${failCount}. Revisa el detalle en la lista.`,
          });
        }
      } catch (err: any) {
        setStatusMessage({
          type: 'err',
          text: err?.message || (isEn ? 'Error syncing calendars.' : 'Error al sincronizar calendarios.'),
        });
      }
    });
  };

  const handleDeleteExternalCalendar = (calId: string, calName: string) => {
    const confirmMsg = isEn
      ? `Disconnect "${calName}"? Imported blocked dates from this link will be removed.`
      : `¿Desconectar "${calName}"? Se eliminarán las fechas bloqueadas importadas de este enlace.`;
    if (!confirm(confirmMsg)) {
      return;
    }
    setStatusMessage(null);
    startTransition(async () => {
      try {
        await deleteExternalCalendarFeed(propertyId, calId);
        await loadBundle();
        setStatusMessage({
          type: 'ok',
          text: isEn ? `Calendar "${calName}" disconnected.` : `Calendario "${calName}" desconectado.`,
        });
      } catch (err: any) {
        setStatusMessage({
          type: 'err',
          text:
            err?.message ||
            (isEn ? 'Could not disconnect calendar.' : 'No se pudo desconectar el calendario.'),
        });
      }
    });
  };

  const getPlatformBadge = (platform?: string) => {
    switch (platform) {
      case 'airbnb':
        return { label: 'Airbnb', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
      case 'booking':
        return { label: 'Booking.com', cls: 'bg-blue-50 text-blue-700 border-blue-200' };
      case 'vrbo':
        return { label: 'Vrbo', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
      case 'expedia':
        return { label: 'Expedia', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
      case 'google':
        return { label: 'Google Calendar', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      case 'ecobooking':
        return { label: 'EcoBooking', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      default:
        return { label: isEn ? 'External' : 'Externo', cls: 'bg-slate-100 text-slate-700 border-slate-200' };
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-700">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex justify-between items-center gap-4">
          <div className="min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400">
              {isEn ? 'Dynamic Pricing Engine' : 'Motor de Precios Dinámicos'}
            </span>
            <h3 className="text-base font-extrabold truncate">{propertyTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Cerrar'}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Pestañas */}
        <div className="flex border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-4 pt-2 gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'calendar'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 border-t border-x border-slate-200 dark:border-slate-700 -mb-px'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <CalendarDaysIcon className="w-4 h-4" />
            {isEn ? 'Calendar by Date' : 'Calendario por Fecha'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('base')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'base'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 border-t border-x border-slate-200 dark:border-slate-700 -mb-px'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <ShieldCheckIcon className="w-4 h-4" />
            {isEn ? 'Base & Guardrails' : 'Base y Protección'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rules')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'rules'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 border-t border-x border-slate-200 dark:border-slate-700 -mb-px'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <SparklesIcon className="w-4 h-4" />
            {isEn ? 'Rules & Seasons' : 'Reglas y Temporadas'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sync')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === 'sync'
                ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-400 border-t border-x border-slate-200 dark:border-slate-700 -mb-px'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <ArrowPathIcon className="w-4 h-4" />
            {isEn ? 'Sync (Airbnb / Booking)' : 'Sincronizar (Airbnb / Booking)'}
            {(bundle?.externalCalendars.length || 0) > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-extrabold">
                {bundle?.externalCalendars.length}
              </span>
            )}
          </button>
        </div>

        {/* Contenido */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-5 flex-1">
          {statusMessage && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold border ${
                statusMessage.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {loading && !bundle ? (
            <div className="py-12 text-center text-xs text-slate-400">
              {isEn ? 'Loading pricing calendar...' : 'Cargando calendario de tarifas...'}
            </div>
          ) : activeTab === 'calendar' ? (
            <div className="space-y-4">
              {bundle && bundle.siblingProperties.length > 1 && (
                <div className="p-3 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800 flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-900 dark:text-indigo-200">
                  <div className="flex items-center gap-2 min-w-0">
                    <LinkIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span className="leading-snug">
                      {isEn ? (
                        <>
                          <strong>Shared calendar ({bundle.siblingProperties.length} versions):</strong> bookings and manual blocks sync across all versions; custom rates apply only to this version.
                        </>
                      ) : (
                        <>
                          <strong>Calendario compartido ({bundle.siblingProperties.length} presentaciones):</strong> las reservas y bloqueos manuales se sincronizan en todas las versiones; las tarifas personalizadas son exclusivas de esta presentación.
                        </>
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('sync')}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-700 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 shrink-0"
                  >
                    {isEn ? 'View sync' : 'Ver sincronización'}
                  </button>
                </div>
              )}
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

              <div className="md:col-span-5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-4 space-y-3.5">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    {isEn ? 'Selected range' : 'Rango seleccionado'}
                  </span>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                    {formatDate(rangeStart)}
                    {rangeEnd && rangeEnd !== rangeStart ? ` → ${formatDate(rangeEnd)}` : ''}
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {isEn ? 'Availability' : 'Disponibilidad'}
                  </label>
                  <select
                    value={dayStatus}
                    onChange={(e) => setDayStatus(e.target.value as CalendarDayStatus)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <option value="available">{isEn ? 'Available' : 'Disponible'}</option>
                    <option value="blocked">
                      {isEn ? 'Blocked (Unavailable)' : 'Bloqueado (No disponible)'}
                    </option>
                  </select>
                </div>

                {dayStatus === 'available' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        {isEn ? 'Custom nightly rate (COP)' : 'Precio manual por noche (COP)'}
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={customPriceInput}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => setCustomPriceInput(sanitizePositiveDigits(e.target.value))}
                        placeholder={`${isEn ? 'E.g.' : 'Ej.'} ${Math.round((bundle?.basePrice || 250000) * 1.2)}`}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">
                        {isEn
                          ? 'Leave blank to apply automatic rules.'
                          : 'Déjalo vacío para usar las reglas automáticas.'}
                      </p>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        {isEn ? 'Minimum stay (nights)' : 'Estadía mínima (noches)'}
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={minStayInput}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => setMinStayInput(sanitizePositiveDigits(e.target.value))}
                        placeholder={isEn ? 'E.g. 2' : 'Ej. 2'}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {isEn ? 'Label / Note (visible in breakdown)' : 'Etiqueta / Nota (visible en detalle)'}
                  </label>
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder={
                      isEn ? 'E.g. Holiday Weekend, Sea Festival...' : 'Ej. Puente Festivo, Fiestas del Mar...'
                    }
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSaveCalendarRange(false)}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-extrabold transition-colors"
                  >
                    {isPending
                      ? isEn
                        ? 'Saving...'
                        : 'Guardando...'
                      : isEn
                        ? 'Apply to selected dates'
                        : 'Aplicar a fechas seleccionadas'}
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSaveCalendarRange(true)}
                    className="w-full py-2 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl text-[11px] font-bold transition-colors"
                  >
                    {isEn ? 'Restore automatic rate' : 'Restaurar tarifa automática'}
                  </button>
                </div>
              </div>
              </div>
            </div>
          ) : activeTab === 'base' ? (
            <form onSubmit={handleSaveBaseConfig} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/60 text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
                <p>
                  {isEn ? (
                    <>
                      <strong>Profitability protection (Guardrails):</strong> even when long-stay or last-minute discounts apply, the engine will <strong>never</strong> charge below your minimum price floor.
                    </>
                  ) : (
                    <>
                      <strong>Protección de rentabilidad (Guardrails):</strong> aunque actives descuentos por estadía larga o último minuto, el sistema <strong>nunca</strong> cobrará por debajo de tu piso mínimo.
                    </>
                  )}
                </p>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                  {isEn ? (
                    <>
                      <strong>EcoBooking Fee (10%):</strong> guests see a 100% transparent checkout (nights + cleaning fee). The 10% host fee is deducted from your payout (you receive 90% net).
                    </>
                  ) : (
                    <>
                      <strong>Comisión EcoBooking (10%):</strong> el huésped ve un cobro 100% limpio (noches + tarifa de aseo). La comisión del 10% se descuenta de tu liquidación como anfitrión (recibes el 90% neto).
                    </>
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isEn ? 'Base weekday rate (COP) *' : 'Precio base entre semana (COP) *'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={basePrice}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setBasePrice(sanitizePositiveDigits(e.target.value))}
                    className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isEn ? 'Weekend rate Fri–Sat (COP)' : 'Precio fin de semana Vie–Sáb (COP)'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={weekendPrice}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setWeekendPrice(sanitizePositiveDigits(e.target.value))}
                    placeholder={
                      isEn ? 'Optional (uses base rate if empty)' : 'Opcional (usa base si está vacío)'
                    }
                    className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isEn ? 'Minimum price floor (COP)' : 'Piso mínimo de protección (COP)'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={minPriceFloor}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setMinPriceFloor(sanitizePositiveDigits(e.target.value))}
                    placeholder={isEn ? 'E.g. 180000' : 'Ej. 180000'}
                    className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isEn ? 'Maximum price ceiling (COP)' : 'Techo máximo (COP)'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={maxPriceCeiling}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setMaxPriceCeiling(sanitizePositiveDigits(e.target.value))}
                    placeholder={isEn ? 'Optional' : 'Opcional'}
                    className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isEn
                      ? 'Cleaning fee — one-time per stay (COP)'
                      : 'Tarifa de aseo — pago único por estadía (COP)'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={cleaningFee}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setCleaningFee(e.target.value.replace(/\D/g, ''))}
                    placeholder={
                      isEn ? '0 (Cleaning service included)' : '0 (Servicio de aseo incluido)'
                    }
                    className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isEn ? 'Default minimum stay (nights)' : 'Estadía mínima general (noches)'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={minNightsDefault}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setMinNightsDefault(sanitizePositiveDigits(e.target.value))}
                    className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold shadow-sm"
                >
                  {isPending
                    ? isEn
                      ? 'Saving...'
                      : 'Guardando...'
                    : isEn
                      ? 'Save configuration'
                      : 'Guardar configuración'}
                </button>
              </div>
            </form>
          ) : activeTab === 'rules' ? (
            <div className="space-y-6">
              {/* Presets de 1 clic para Colombia / Santa Marta */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isEn
                    ? 'Recommended templates (Colombia / Santa Marta)'
                    : 'Plantillas recomendadas (Colombia / Santa Marta)'}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {COLOMBIA_SEASON_PRESETS.map((preset) => (
                    <div
                      key={preset.id}
                      className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                          {isEn && 'nameEn' in preset ? preset.nameEn : preset.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {isEn && 'descriptionEn' in preset ? preset.descriptionEn : preset.description}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleApplyPreset(preset)}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-[11px] font-bold shrink-0 transition-colors"
                      >
                        {isEn ? '+ Enable' : '+ Activar'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Reglas actuales del alojamiento */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isEn
                    ? `Configured rules (${bundle?.rules.length || 0})`
                    : `Reglas configuradas (${bundle?.rules.length || 0})`}
                </h4>
                {bundle && bundle.rules.length > 0 ? (
                  <div className="space-y-2">
                    {bundle.rules.map((rule) => (
                      <div
                        key={rule.id}
                        className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                              {rule.name}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {rule.rule_type}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {isEn ? 'Adjustment:' : 'Ajuste:'}{' '}
                            <strong>
                              {rule.adjustment_type === 'PERCENTAGE'
                                ? `${rule.adjustment_value > 0 ? '+' : ''}${rule.adjustment_value}%`
                                : `$${Math.abs(rule.adjustment_value).toLocaleString(isEn ? 'en-US' : 'es-CO')} COP`}
                            </strong>
                            {rule.start_date && rule.end_date
                              ? ` · ${formatDate(rule.start_date)} ${isEn ? 'to' : 'al'} ${formatDate(rule.end_date)}`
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
                            {rule.is_active
                              ? isEn
                                ? 'Active'
                                : 'Activa'
                              : isEn
                                ? 'Paused'
                                : 'Pausada'}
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
                            aria-label={isEn ? 'Delete rule' : 'Eliminar regla'}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">
                    {isEn
                      ? 'No dynamic pricing rules enabled yet. Enable a preset above or create one below.'
                      : 'Aún no tienes reglas dinámicas activas. Usa una plantilla arriba o crea una abajo.'}
                  </p>
                )}
              </div>

              {/* Crear regla personalizada */}
              <form
                onSubmit={handleCreateCustomRule}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-3"
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-200">
                  <AdjustmentsHorizontalIcon className="w-4 h-4 text-emerald-600" />
                  {isEn ? 'Create custom rule' : 'Crear regla personalizada'}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    placeholder={
                      isEn ? 'Rule name (e.g. Sea Festival)' : 'Nombre (ej. Fiestas del Mar)'
                    }
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100"
                  />
                  <select
                    value={ruleType}
                    onChange={(e) => setRuleType(e.target.value as PricingRuleType)}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <option value="SEASONAL">{isEn ? 'Season / Event' : 'Temporada / Evento'}</option>
                    <option value="WEEKEND">
                      {isEn ? 'Weekend (Fri–Sat)' : 'Fin de semana (Vie–Sáb)'}
                    </option>
                    <option value="LONG_STAY">
                      {isEn ? 'Long-stay discount' : 'Descuento estadía larga'}
                    </option>
                    <option value="LAST_MINUTE">
                      {isEn ? 'Last-minute deal' : 'Oferta último minuto'}
                    </option>
                    <option value="EARLY_BIRD">
                      {isEn ? 'Early-bird (30+ days)' : 'Reserva anticipada (30+ días)'}
                    </option>
                  </select>

                  <select
                    value={ruleAdjType}
                    onChange={(e) => setRuleAdjType(e.target.value as PricingAdjustmentType)}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <option value="PERCENTAGE">
                      {isEn ? 'Percentage (e.g. +20 or -15)' : 'Porcentaje (ej. +20 o -15)'}
                    </option>
                    <option value="FIXED_AMOUNT">
                      {isEn ? 'Fixed amount COP (+/-)' : 'Monto fijo COP (+/-)'}
                    </option>
                    <option value="OVERRIDE">
                      {isEn ? 'Fixed nightly rate (COP)' : 'Tarifa fija por noche (COP)'}
                    </option>
                  </select>

                  <input
                    type="number"
                    required
                    value={ruleAdjValue}
                    onChange={(e) => setRuleAdjValue(e.target.value)}
                    placeholder={isEn ? 'Value (e.g. 20 or -10)' : 'Valor (ej. 20 o -10)'}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100"
                  />

                  {ruleType === 'SEASONAL' && (
                    <>
                      <input
                        type="date"
                        required
                        min={todayStr}
                        value={ruleStartDate}
                        onChange={(e) => setRuleStartDate(e.target.value)}
                        className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100"
                      />
                      <input
                        type="date"
                        required
                        min={ruleStartDate || todayStr}
                        value={ruleEndDate}
                        onChange={(e) => setRuleEndDate(e.target.value)}
                        className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100"
                      />
                    </>
                  )}

                  {ruleType === 'LONG_STAY' && (
                    <input
                      type="number"
                      min={2}
                      value={ruleMinNights}
                      onChange={(e) => setRuleMinNights(e.target.value)}
                      placeholder={
                        isEn ? 'Minimum nights (e.g. 4)' : 'Mínimo de noches (ej. 4)'
                      }
                      className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100"
                    />
                  )}

                  {ruleType === 'LAST_MINUTE' && (
                    <input
                      type="number"
                      min={1}
                      value={ruleDaysBefore}
                      onChange={(e) => setRuleDaysBefore(e.target.value)}
                      placeholder={
                        isEn ? 'Days before check-in (e.g. 4)' : 'Días antes de llegada (ej. 4)'
                      }
                      className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100"
                    />
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isPending}
                    className="px-4 py-2 bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors"
                  >
                    {isEn ? 'Save rule' : 'Guardar regla'}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            /* PESTAÑA DE SINCRONIZACIÓN ICAL Y CALENDARIO COMPARTIDO */
            <div className="space-y-5">
              {/* 1. Unidad compartida y presentaciones vinculadas */}
              <div className="p-4 rounded-2xl border border-indigo-100 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/30 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <LinkIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-indigo-900 dark:text-indigo-200">
                      {isEn ? 'Shared Master Calendar' : 'Calendario Maestro Compartido'}
                    </h4>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                    {bundle && bundle.siblingProperties.length > 0
                      ? isEn
                        ? `${bundle.siblingProperties.length} linked version${bundle.siblingProperties.length === 1 ? '' : 's'}`
                        : `${bundle.siblingProperties.length} presentación${bundle.siblingProperties.length === 1 ? '' : 'es'} vinculada${bundle.siblingProperties.length === 1 ? '' : 's'}`
                      : isEn
                        ? 'Individual calendar'
                        : 'Calendario individual'}
                  </span>
                </div>

                {bundle?.inventoryUnitId && (
                  <form onSubmit={handleRenameUnit} className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={unitNameInput}
                      onChange={(e) => setUnitNameInput(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Internal name of physical unit (e.g. Suite 402)'
                          : 'Nombre interno de la unidad física (ej. Suite 402)'
                      }
                      className="flex-1 px-3 py-2 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      disabled={isPending}
                      className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shrink-0 transition-colors"
                    >
                      {isEn ? 'Rename unit' : 'Renombrar unidad'}
                    </button>
                  </form>
                )}

                {bundle && bundle.siblingProperties.length > 1 ? (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {isEn
                        ? 'Versions sharing this availability calendar:'
                        : 'Versiones que comparten este mismo calendario de disponibilidad:'}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {bundle.siblingProperties.map((sib) => (
                        <div
                          key={sib.id}
                          className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                            sib.id === propertyId
                              ? 'bg-white dark:bg-slate-900 border-emerald-300 ring-1 ring-emerald-200'
                              : 'bg-white/80 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-slate-800 dark:text-slate-100 truncate">{sib.title}</div>
                            <div className="text-[10px] text-slate-500">
                              ${Math.round(sib.price_per_night).toLocaleString(isEn ? 'en-US' : 'es-CO')} COP / {isEn ? 'night' : 'noche'}
                            </div>
                          </div>
                          {sib.id === propertyId && (
                            <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 shrink-0">
                              {isEn ? 'Current' : 'Actual'}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isEn ? (
                      <>
                        Use the <strong>&ldquo;Create version&rdquo;</strong> button on the property card to create alternate presentations (e.g. Romantic Package, All-Inclusive) with custom prices and photos while sharing this exact calendar.
                      </>
                    ) : (
                      <>
                        Usa el botón <strong>&ldquo;Crear versión&rdquo;</strong> en la tarjeta del alojamiento para crear otras presentaciones (ej. Plan Romántico, Todo Incluido) con precios y fotos distintos compartiendo este mismo calendario.
                      </>
                    )}
                  </p>
                )}
              </div>

              {/* 2. Exportar calendario EcoBooking (.ics) hacia Airbnb / Booking / Vrbo */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 space-y-3">
                <div>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                    {isEn
                      ? '1. Export EcoBooking calendar (to Airbnb, Booking, Vrbo)'
                      : '1. Exportar calendario de EcoBooking (hacia Airbnb, Booking, Vrbo)'}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {isEn ? (
                      <>
                        Paste this link into the <strong>Import calendar (iCal)</strong> section on Airbnb, Booking.com, Vrbo, or Expedia to automatically block bookings made on any of your EcoBooking versions.
                      </>
                    ) : (
                      <>
                        Pega este enlace en la sección <strong>Importar calendario (iCal)</strong> de Airbnb, Booking.com, Vrbo o Expedia para bloquear allá las reservas realizadas en cualquiera de tus versiones de EcoBooking.
                      </>
                    )}
                  </p>
                </div>

                {icalExportUrl ? (
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        readOnly
                        value={icalExportUrl}
                        onFocus={(e) => e.currentTarget.select()}
                        className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-[11px] font-mono text-slate-700 dark:text-slate-200"
                      />
                      <button
                        type="button"
                        onClick={handleCopyIcalUrl}
                        className="px-3.5 py-2 bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                      >
                        {copiedIcal ? (
                          <>
                            <CheckIcon className="w-4 h-4 text-emerald-300" />
                            <span>{isEn ? 'Copied!' : '¡Copiado!'}</span>
                          </>
                        ) : (
                          <>
                            <ClipboardDocumentIcon className="w-4 h-4" />
                            <span>{isEn ? 'Copy link' : 'Copiar enlace'}</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                      <span>
                        {isEn
                          ? 'Only exports native EcoBooking bookings and blocks (prevents sync loops).'
                          : 'Solo exporta reservas y bloqueos propios de EcoBooking (sin bucles).'}
                      </span>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={handleRegenerateIcalToken}
                        className="text-rose-500 hover:text-rose-700 font-bold underline shrink-0"
                      >
                        {isEn ? 'Regenerate link' : 'Regenerar enlace'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleEnableIcalExport}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold transition-colors"
                  >
                    {isPending
                      ? isEn
                        ? 'Generating...'
                        : 'Generando...'
                      : isEn
                        ? 'Enable iCal export link (.ics)'
                        : 'Activar enlace iCal de exportación (.ics)'}
                  </button>
                )}
              </div>

              {/* 3. Importar calendarios externos (Airbnb, Booking.com, Vrbo, etc.) */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                      {isEn
                        ? '2. Import external calendars (Airbnb, Booking, Vrbo, etc.)'
                        : '2. Importar calendarios externos (Airbnb, Booking, Vrbo, etc.)'}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {isEn ? (
                        <>
                          Paste the <strong>Export calendar (.ics)</strong> link from each external platform to automatically block those dates across all versions of this property.
                        </>
                      ) : (
                        <>
                          Pega el enlace <strong>Exportar calendario (.ics)</strong> de cada plataforma externa para bloquear automáticamente esas fechas en todas las versiones de este alojamiento.
                        </>
                      )}
                    </p>
                  </div>
                  {(bundle?.externalCalendars.length || 0) > 0 && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleManualSyncAll}
                      className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                    >
                      <ArrowPathIcon className={`w-3.5 h-3.5 ${isPending ? 'animate-spin' : ''}`} />
                      <span>{isEn ? 'Sync now' : 'Sincronizar ahora'}</span>
                    </button>
                  )}
                </div>

                {/* Lista de calendarios conectados */}
                {bundle && bundle.externalCalendars.length > 0 ? (
                  <div className="space-y-2">
                    {bundle.externalCalendars.map((cal) => {
                      const badge = getPlatformBadge(cal.platform);
                      return (
                        <div
                          key={cal.id}
                          className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${badge.cls}`}>
                                {badge.label}
                              </span>
                              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{cal.name}</span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  cal.last_sync_status === 'ok'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : cal.last_sync_status === 'error'
                                      ? 'bg-rose-50 text-rose-700'
                                      : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {cal.last_sync_status === 'ok'
                                  ? isEn
                                    ? `✓ ${cal.events_count} events`
                                    : `✓ ${cal.events_count} eventos`
                                  : cal.last_sync_status === 'error'
                                    ? isEn
                                      ? 'Read error'
                                      : 'Error al leer'
                                    : isEn
                                      ? 'Pending'
                                      : 'Pendiente'}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400 truncate font-mono">{cal.ical_url}</p>
                            {cal.last_synced_at && (
                              <p className="text-[10px] text-slate-400">
                                {isEn ? 'Last synced:' : 'Última sincronización:'}{' '}
                                {new Date(cal.last_synced_at).toLocaleString(isEn ? 'en-US' : 'es-CO')}
                              </p>
                            )}
                            {cal.last_sync_error && (
                              <p className="text-[10px] font-semibold text-rose-600">{cal.last_sync_error}</p>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDeleteExternalCalendar(cal.id, cal.name)}
                            aria-label={isEn ? `Disconnect ${cal.name}` : `Desconectar ${cal.name}`}
                            className="self-end sm:self-center p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">
                    {isEn
                      ? 'No external calendars connected yet. Add your .ics link from Airbnb, Booking.com, Vrbo, Expedia, or Google Calendar below.'
                      : 'Aún no has conectado calendarios externos. Agrega abajo tu enlace .ics de Airbnb, Booking.com, Vrbo, Expedia o Google Calendar.'}
                  </p>
                )}

                {/* Formulario para conectar nuevo calendario externo */}
                <form onSubmit={handleAddExternalCalendar} className="pt-2 border-t border-slate-200/80 dark:border-slate-700 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        {isEn ? 'Platform' : 'Plataforma'}
                      </label>
                      <select
                        value={extPlatform}
                        onChange={(e) => setExtPlatform(e.target.value as ExternalCalendarPlatform)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <option value="airbnb">Airbnb</option>
                        <option value="booking">Booking.com</option>
                        <option value="vrbo">Vrbo / HomeAway</option>
                        <option value="expedia">Expedia</option>
                        <option value="google">Google Calendar</option>
                        <option value="other">
                          {isEn ? 'Other platform (iCal .ics)' : 'Otra plataforma (iCal .ics)'}
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        {isEn ? 'Custom label (optional)' : 'Nombre identificador (opcional)'}
                      </label>
                      <input
                        type="text"
                        value={extName}
                        onChange={(e) => setExtName(e.target.value)}
                        placeholder={isEn ? 'E.g. Airbnb Master Suite' : 'Ej. Airbnb Suite Principal'}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      {isEn ? 'iCal calendar URL (.ics) *' : 'URL del calendario iCal (.ics) *'}
                    </label>
                    <input
                      type="url"
                      required
                      value={extUrl}
                      onChange={(e) => setExtUrl(e.target.value)}
                      placeholder="https://www.airbnb.com/calendar/ical/123456.ics?s=..."
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isPending}
                      className="px-4 py-2 bg-slate-900 dark:bg-indigo-600 hover:bg-indigo-600 dark:hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-colors"
                    >
                      {isPending
                        ? isEn
                          ? 'Connecting...'
                          : 'Conectando...'
                        : isEn
                          ? '+ Connect & sync'
                          : '+ Conectar y sincronizar'}
                    </button>
                  </div>
                </form>
              </div>

              {/* 4. Próximas fechas ocupadas sincronizadas */}
              {bundle && bundle.bookedRanges.length > 0 && (
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 space-y-2.5">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {isEn
                      ? `Upcoming booked dates on this calendar (${bundle.bookedRanges.length})`
                      : `Próximas fechas ocupadas en este calendario (${bundle.bookedRanges.length})`}
                  </h4>
                  <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                    {bundle.bookedRanges.slice(0, 15).map((r, idx) => {
                      const badge = getPlatformBadge(r.source);
                      return (
                        <div
                          key={`${r.start_date}-${r.end_date}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 text-[11px] py-1.5 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700"
                        >
                          <span className="font-bold text-slate-700 dark:text-slate-200">
                            {formatDate(r.start_date)} → {formatDate(r.end_date)}
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.cls}`}>
                            {r.label || badge.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
