'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ChatBubbleLeftRightIcon,
  MagnifyingGlassIcon,
  PaperAirplaneIcon,
  ShieldCheckIcon,
  ChevronLeftIcon,
  CalendarDaysIcon,
  MapPinIcon,
  SparklesIcon,
  CheckIcon,
  InformationCircleIcon,
  ArrowTopRightOnSquareIcon,
} from '@heroicons/react/24/outline';
import type { ChatMessage, ConversationSummary } from '@/app/lib/definitions';
import {
  HOST_QUICK_REPLIES,
  HOST_QUICK_REPLIES_EN,
  GUEST_STARTER_PROMPTS,
  GUEST_STARTER_PROMPTS_EN,
} from '@/app/lib/messaging-templates';
import { formatDateToLocal } from '@/app/lib/utils';
import { useCurrency } from '@/app/ui/currency-context';
import { getLocalizedPropertyPath } from '@/app/lib/i18n';

interface InboxClientProps {
  currentUserId: string;
  currentUserName: string;
  initialConversationId: string | null;
}

type FilterTab = 'all' | 'unread' | 'booked' | 'inquiries';

function formatPriceCOP(val: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(val || 0);
}

function formatShortTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRelativeDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) return formatShortTime(iso);

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return 'Ayer';

  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
}

function formatDateDivider(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) return 'Hoy';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return 'Ayer';

  return date.toLocaleDateString('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export default function InboxClient({
  currentUserId,
  initialConversationId,
}: InboxClientProps) {
  const { locale, formatPrice } = useCurrency();
  const isEn = locale === 'en';
  const formatDate = (d: string) => formatDateToLocal(d, isEn ? 'en-US' : 'es-ES');
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(initialConversationId);
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(Boolean(initialConversationId));

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [counterpartyLastReadAt, setCounterpartyLastReadAt] = useState<string | null>(null);
  const [hasConfirmedBooking, setHasConfirmedBooking] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{ type: 'warn' | 'err'; text: string } | null>(
    null
  );
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [showContextMobile, setShowContextMobile] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef<number>(0);

  const fetchConversations = useCallback(async (silent = false) => {
    if (!silent) setLoadingList(true);
    try {
      const res = await fetch('/api/messages/conversations', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const list: ConversationSummary[] = data.conversations || [];
      setConversations(list);

      setSelectedId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        if (initialConversationId && list.some((c) => c.id === initialConversationId)) {
          return initialConversationId;
        }
        return list.length > 0 ? list[0].id : null;
      });
    } catch (err) {
      console.error('Error cargando conversaciones:', err);
    } finally {
      if (!silent) setLoadingList(false);
    }
  }, [initialConversationId]);

  const fetchThread = useCallback(async (conversationId: string, silent = false) => {
    if (!silent) setLoadingMessages(true);
    try {
      const res = await fetch(`/api/messages/conversations/${conversationId}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      setMessages(data.messages || []);
      setCounterpartyLastReadAt(data.counterpartyLastReadAt || null);
      setHasConfirmedBooking(Boolean(data.hasConfirmedBooking));

      // Limpiar contador local de no leídos de esta conversación
      setConversations((prev) =>
        prev.map((c) => (c.id === conversationId ? { ...c, unread_count: 0 } : c))
      );
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ecobooking:messages-updated'));
      }
    } catch (err) {
      console.error('Error cargando mensajes:', err);
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  }, []);

  // Carga inicial
  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchConversations(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchConversations]);

  // Cargar hilo al seleccionar conversación
  useEffect(() => {
    if (!selectedId) {
      return;
    }
    prevMsgCountRef.current = 0;
    const timer = setTimeout(() => {
      setSendFeedback(null);
      setShowContextMobile(false);
      void fetchThread(selectedId, false);
    }, 0);
    return () => clearTimeout(timer);
  }, [selectedId, fetchThread]);

  // Polling ligero en tiempo real (pausa automáticamente cuando la pestaña está oculta)
  useEffect(() => {
    const listInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchConversations(true);
      }
    }, 10000);

    const threadInterval = setInterval(() => {
      if (document.visibilityState === 'visible' && selectedId) {
        fetchThread(selectedId, true);
      }
    }, 4500);

    return () => {
      clearInterval(listInterval);
      clearInterval(threadInterval);
    };
  }, [selectedId, fetchConversations, fetchThread]);

  // Auto-scroll suave cuando llegan nuevos mensajes
  useEffect(() => {
    if (messages.length > prevMsgCountRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: prevMsgCountRef.current === 0 ? 'auto' : 'smooth' });
    }
    prevMsgCountRef.current = messages.length;
  }, [messages]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId) || null,
    [conversations, selectedId]
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filterTab === 'unread' && c.unread_count === 0) return false;
      if (filterTab === 'booked' && !c.has_confirmed_booking) return false;
      if (filterTab === 'inquiries' && c.has_confirmed_booking) return false;

      if (!q) return true;
      const counterparty = c.viewer_role === 'guest' ? c.host_name : c.guest_name;
      return (
        c.property_title.toLowerCase().includes(q) ||
        c.property_city.toLowerCase().includes(q) ||
        counterparty.toLowerCase().includes(q) ||
        (c.last_message_preview || '').toLowerCase().includes(q)
      );
    });
  }, [conversations, filterTab, searchQuery]);

  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + c.unread_count, 0),
    [conversations]
  );

  const handleSelectConversation = (convId: string) => {
    setSelectedId(convId);
    setMobileShowChat(true);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('c', convId);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleSendMessage = async (textOverride?: string) => {
    if (!selectedId || sending) return;
    const text = (textOverride ?? draft).trim();
    if (!text) return;

    setSending(true);
    setSendFeedback(null);

    try {
      const res = await fetch(`/api/messages/conversations/${selectedId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: text }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.message) {
        throw new Error(data?.error || 'No se pudo enviar el mensaje.');
      }

      if (!textOverride) {
        setDraft('');
      }
      setShowQuickReplies(false);

      if (data.wasRedacted) {
        setSendFeedback({
          type: 'warn',
          text: 'Por seguridad de ambos, ocultamos teléfonos, correos o enlaces externos hasta que la reserva esté confirmada.',
        });
      }

      setMessages((prev) => [...prev, data.message]);
      setConversations((prev) =>
        prev
          .map((c) =>
            c.id === selectedId
              ? {
                  ...c,
                  last_message_preview: data.message.body.slice(0, 220),
                  last_message_at: data.message.created_at,
                  unread_count: 0,
                }
              : c
          )
          .sort((a, b) => b.last_message_at.localeCompare(a.last_message_at))
      );
    } catch (err: any) {
      setSendFeedback({
        type: 'err',
        text: err?.message || 'Error al enviar el mensaje. Inténtalo nuevamente.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const isHostViewer = activeConversation?.viewer_role === 'host';
  const counterpartyName = activeConversation
    ? isHostViewer
      ? activeConversation.guest_name
      : activeConversation.host_name
    : '';
  const counterpartyRoleLabel = isHostViewer
    ? isEn
      ? 'Guest'
      : 'Huésped'
    : isEn
      ? 'Host'
      : 'Anfitrión';

  return (
    <div className="max-w-7xl mx-auto py-4 sm:py-6 animate-in fade-in duration-300">
      {/* Encabezado compacto */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 px-1">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-slate-900 text-emerald-400 flex items-center justify-center shadow-sm">
            <ChatBubbleLeftRightIcon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
              {isEn ? 'Message Center' : 'Centro de Mensajes'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEn
                ? 'Direct and protected communication between hosts and guests.'
                : 'Comunicación directa y protegida entre anfitriones y huéspedes.'}
            </p>
          </div>
        </div>

        {totalUnread > 0 && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            {totalUnread}{' '}
            {isEn
              ? totalUnread === 1
                ? 'unread message'
                : 'unread messages'
              : `mensaje${totalUnread === 1 ? '' : 's'} sin leer`}
          </span>
        )}
      </div>

      {/* Contenedor principal 3 columnas estilo Airbnb */}
      <div className="bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-3xl shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-185px)] min-h-[540px]">
        {/* COLUMNA 1: BANDEJA DE CONVERSACIONES */}
        <aside
          className={`lg:col-span-4 xl:col-span-3 border-r border-slate-100 dark:border-slate-700 flex flex-col min-h-0 ${
            mobileShowChat ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Buscador y Filtros */}
          <div className="p-3.5 border-b border-slate-100 dark:border-slate-700 space-y-2.5 bg-slate-50/60 dark:bg-slate-900/50">
            <div className="relative flex items-center">
              <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isEn ? 'Search person or property...' : 'Buscar persona o alojamiento...'
                }
                className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-400"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {(
                [
                  { id: 'all', label: isEn ? 'All' : 'Todos' },
                  { id: 'unread', label: isEn ? 'Unread' : 'Sin leer' },
                  { id: 'booked', label: isEn ? 'Confirmed' : 'Confirmadas' },
                  { id: 'inquiries', label: isEn ? 'Inquiries' : 'Consultas' },
                ] as Array<{ id: FilterTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                    filterTab === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Lista de conversaciones */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loadingList ? (
              <div className="p-6 space-y-3 animate-pulse">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-3 items-center">
                    <div className="w-12 h-12 rounded-2xl bg-slate-200 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-slate-200 rounded w-2/3" />
                      <div className="h-2.5 bg-slate-100 rounded w-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredConversations.length > 0 ? (
              filteredConversations.map((conv) => {
                const isSelected = conv.id === selectedId;
                const otherName = conv.viewer_role === 'guest' ? conv.host_name : conv.guest_name;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv.id)}
                    className={`w-full text-left p-3.5 flex gap-3 items-start transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/75 border-l-4 border-l-emerald-500'
                        : 'hover:bg-slate-50 border-l-4 border-l-transparent'
                    }`}
                  >
                    <div className="relative w-12 h-12 rounded-2xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/70">
                      {conv.property_image ? (
                        <Image
                          src={conv.property_image}
                          alt={conv.property_title}
                          fill
                          sizes="48px"
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-extrabold text-slate-400">
                          Eco
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-900 truncate">
                          {otherName}
                        </span>
                        <span className="text-[10px] font-medium text-slate-400 shrink-0">
                          {formatRelativeDate(conv.last_message_at)}
                        </span>
                      </div>

                      <p className="text-[11px] font-semibold text-emerald-700 truncate">
                        {conv.property_title}
                      </p>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <p
                          className={`text-[11px] truncate ${
                            conv.unread_count > 0
                              ? 'font-bold text-slate-900'
                              : 'text-slate-500'
                          }`}
                        >
                          {conv.last_message_preview ||
                            (isEn ? 'Conversation started' : 'Conversación iniciada')}
                        </p>
                        {conv.unread_count > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                            {conv.unread_count}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 pt-1">
                        <span
                          className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md ${
                            conv.has_confirmed_booking
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {conv.has_confirmed_booking
                            ? isEn
                              ? 'Confirmed booking'
                              : 'Reserva confirmada'
                            : isEn
                              ? 'Pre-booking inquiry'
                              : 'Consulta previa'}
                        </span>
                        <span className="text-[9px] font-bold text-slate-400 uppercase">
                          {conv.viewer_role === 'host'
                            ? isEn
                              ? 'You are host'
                              : 'Eres anfitrión'
                            : isEn
                              ? 'Trip'
                              : 'Viaje'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <ChatBubbleLeftRightIcon className="w-6 h-6" />
                </div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {conversations.length === 0
                    ? isEn
                      ? 'You have no conversations yet'
                      : 'Aún no tienes conversaciones'
                    : isEn
                      ? 'No conversations match this filter'
                      : 'No hay conversaciones en este filtro'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isEn
                    ? 'You can message any host from a property page or from your bookings.'
                    : 'Puedes escribirle a cualquier anfitrión desde la página de un alojamiento o desde tus reservas.'}
                </p>
                {conversations.length === 0 && (
                  <Link
                    href={isEn ? '/en' : '/'}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                  >
                    {isEn ? 'Explore stays' : 'Explorar alojamientos'}
                  </Link>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* COLUMNA 2: HILO DE CHAT ACTIVO */}
        <section
          className={`lg:col-span-8 xl:col-span-6 flex flex-col min-h-0 bg-slate-50/40 ${
            mobileShowChat ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {activeConversation ? (
            <>
              {/* Cabecera del chat */}
              <div className="px-4 py-3 bg-white border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    aria-label="Volver a conversaciones"
                    className="lg:hidden p-1.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 shrink-0"
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </button>

                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-sm">
                    {counterpartyName.charAt(0).toUpperCase()}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-extrabold text-slate-900 truncate">
                        {counterpartyName}
                      </h2>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
                        {counterpartyRoleLabel}
                      </span>
                    </div>
                    <Link
                      href={`/alojamientos/${activeConversation.property_id}`}
                      className="text-[11px] font-semibold text-emerald-700 hover:underline truncate block"
                    >
                      {activeConversation.property_title} · {activeConversation.property_city}
                    </Link>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowContextMobile((v) => !v)}
                  className="xl:hidden px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 flex items-center gap-1 shrink-0"
                >
                  <InformationCircleIcon className="w-4 h-4 text-emerald-600" />
                  <span className="hidden sm:inline">{isEn ? 'Details' : 'Detalles'}</span>
                </button>
              </div>

              {/* Drawer compacto de contexto para pantallas < xl */}
              {showContextMobile && (
                <div className="xl:hidden p-3 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 dark:text-slate-100 truncate">
                      {activeConversation.property_title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {activeConversation.booking_start_date && activeConversation.booking_end_date
                        ? `${formatDate(activeConversation.booking_start_date)} → ${formatDate(activeConversation.booking_end_date)}`
                        : `${formatPrice(activeConversation.property_price)} ${isEn ? '/ night' : '/ noche'}`}
                    </div>
                  </div>
                  <Link
                    href={getLocalizedPropertyPath(activeConversation.property_id, locale)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] font-bold shrink-0"
                  >
                    {isEn ? 'View listing' : 'Ver anuncio'}
                  </Link>
                </div>
              )}

              {/* Banner de Confianza y Seguridad estilo Airbnb */}
              <div
                className={`px-4 py-2 text-[11px] flex items-center gap-2 border-b shrink-0 ${
                  hasConfirmedBooking
                    ? 'bg-emerald-50/80 border-emerald-100 text-emerald-900'
                    : 'bg-amber-50/80 border-amber-100 text-amber-900'
                }`}
              >
                <ShieldCheckIcon
                  className={`w-4 h-4 shrink-0 ${
                    hasConfirmedBooking ? 'text-emerald-600' : 'text-amber-600'
                  }`}
                />
                <span className="leading-snug">
                  {hasConfirmedBooking
                    ? isEn
                      ? 'Booking confirmed: you can freely coordinate check-in and arrival instructions.'
                      : 'Reserva confirmada: pueden coordinar instrucciones de check-in y llegada con total libertad.'
                    : isEn
                      ? 'EcoBooking Protection: for your safety, phone numbers, emails, and external links are hidden until a booking is confirmed.'
                      : 'Protección EcoBooking: para tu seguridad, teléfonos, correos y enlaces externos se ocultan hasta confirmar la reserva.'}
                </span>
              </div>

              {/* Lista de mensajes */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
                {loadingMessages ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    {isEn ? 'Loading conversation...' : 'Cargando conversación...'}
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-10 text-center space-y-2 max-w-sm mx-auto">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {isEn
                        ? `Start the conversation with ${counterpartyName}!`
                        : `¡Inicia la conversación con ${counterpartyName}!`}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isEn
                        ? 'Use a quick question below or write your message to ask about this stay.'
                        : 'Usa una pregunta rápida abajo o escribe tu mensaje para resolver dudas sobre este alojamiento.'}
                    </p>
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const prevMsg = idx > 0 ? messages[idx - 1] : null;
                    const currDay = msg.created_at.slice(0, 10);
                    const prevDay = prevMsg ? prevMsg.created_at.slice(0, 10) : null;
                    const showDivider = currDay !== prevDay;

                    const isMine = msg.sender_id === currentUserId;
                    const isReadByCounterparty =
                      isMine &&
                      counterpartyLastReadAt !== null &&
                      new Date(msg.created_at).getTime() <=
                        new Date(counterpartyLastReadAt).getTime();

                    return (
                      <div key={msg.id} className="space-y-3">
                        {showDivider && (
                          <div className="flex items-center justify-center my-2">
                            <span className="px-3 py-0.5 rounded-full bg-slate-200/70 text-slate-600 text-[10px] font-bold capitalize">
                              {formatDateDivider(msg.created_at)}
                            </span>
                          </div>
                        )}

                        {msg.message_type === 'system' ? (
                          <div className="flex justify-center">
                            <div className="max-w-md px-4 py-2.5 rounded-2xl bg-white border border-slate-200 shadow-sm text-center text-xs text-slate-700 font-medium leading-relaxed">
                              {msg.body}
                              <div className="text-[10px] text-slate-400 mt-1">
                                {formatShortTime(msg.created_at)}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                            <div
                              className={`max-w-[82%] sm:max-w-[74%] rounded-2xl px-3.5 py-2.5 shadow-sm space-y-1 ${
                                isMine
                                  ? 'bg-slate-900 text-white rounded-br-md'
                                  : 'bg-white border border-slate-200/80 text-slate-800 rounded-bl-md'
                              }`}
                            >
                              {!isMine && msg.sender_name && (
                                <div className="text-[10px] font-extrabold text-emerald-700">
                                  {msg.sender_name}
                                </div>
                              )}
                              <p className="text-xs sm:text-[13px] whitespace-pre-wrap break-words leading-relaxed">
                                {msg.body}
                              </p>
                              {msg.was_redacted && (
                                <div
                                  className={`text-[10px] italic pt-0.5 ${
                                    isMine ? 'text-amber-300' : 'text-amber-700'
                                  }`}
                                >
                                  Dato de contacto ocultado por política de seguridad previa a la reserva.
                                </div>
                              )}
                              <div
                                className={`flex items-center justify-end gap-1 text-[10px] ${
                                  isMine ? 'text-slate-400' : 'text-slate-400'
                                }`}
                              >
                                <span>{formatShortTime(msg.created_at)}</span>
                                {isMine && (
                                  <span
                                    title={isReadByCounterparty ? 'Leído' : 'Enviado'}
                                    className={`inline-flex items-center ${
                                      isReadByCounterparty ? 'text-emerald-400' : 'text-slate-400'
                                    }`}
                                  >
                                    <CheckIcon className="w-3 h-3 stroke-[2.5]" />
                                    {isReadByCounterparty && (
                                      <CheckIcon className="w-3 h-3 -ml-1.5 stroke-[2.5]" />
                                    )}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Feedback de envío / seguridad */}
              {sendFeedback && (
                <div
                  className={`mx-4 mb-2 px-3 py-2 rounded-xl text-[11px] font-semibold border ${
                    sendFeedback.type === 'warn'
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
                >
                  {sendFeedback.text}
                </div>
              )}

              {/* Respuestas rápidas (Anfitrión) / Preguntas rápidas (Huésped) */}
              {showQuickReplies && (
                <div className="px-4 py-2.5 bg-white dark:bg-slate-800 border-t border-slate-100 dark:border-slate-700 space-y-1.5 shrink-0">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      {isHostViewer
                        ? isEn
                          ? 'Host quick replies'
                          : 'Respuestas rápidas de anfitrión'
                        : isEn
                          ? 'Suggested questions'
                          : 'Preguntas frecuentes'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowQuickReplies(false)}
                      className="text-[10px] font-bold text-slate-400 hover:text-slate-600"
                    >
                      {isEn ? 'Hide' : 'Ocultar'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {isHostViewer
                      ? (isEn ? HOST_QUICK_REPLIES_EN : HOST_QUICK_REPLIES).map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => {
                              setDraft(tpl.text);
                              setShowQuickReplies(false);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-bold transition-colors text-left"
                          >
                            {tpl.label}
                          </button>
                        ))
                      : (isEn ? GUEST_STARTER_PROMPTS_EN : GUEST_STARTER_PROMPTS).map((q, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              setDraft(q);
                              setShowQuickReplies(false);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 hover:bg-emerald-50 border border-slate-200 dark:border-slate-700 hover:border-emerald-200 text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition-colors text-left"
                          >
                            {q}
                          </button>
                        ))}
                  </div>
                </div>
              )}

              {/* Compositor de mensajes */}
              <div className="p-3 bg-white dark:bg-slate-800 border-t border-slate-200/80 dark:border-slate-700 shrink-0">
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowQuickReplies((v) => !v)}
                    title={
                      isHostViewer
                        ? isEn
                          ? 'Insert quick reply'
                          : 'Insertar respuesta rápida'
                        : isEn
                          ? 'Suggested questions'
                          : 'Preguntas sugeridas'
                    }
                    className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                      showQuickReplies
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    <SparklesIcon className="w-5 h-5" />
                  </button>

                  <textarea
                    rows={1}
                    maxLength={2000}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={
                      isEn
                        ? `Write a message to ${counterpartyName}...`
                        : `Escribe un mensaje a ${counterpartyName}...`
                    }
                    className="flex-1 resize-none px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-400 max-h-28"
                  />

                  <button
                    type="button"
                    disabled={sending || !draft.trim()}
                    onClick={() => handleSendMessage()}
                    aria-label={isEn ? 'Send message' : 'Enviar mensaje'}
                    className="p-2.5 sm:px-4 sm:py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all shrink-0"
                  >
                    <PaperAirplaneIcon className="w-4 h-4" />
                    <span className="hidden sm:inline">
                      {sending ? (isEn ? 'Sending...' : 'Enviando...') : isEn ? 'Send' : 'Enviar'}
                    </span>
                  </button>
                </div>
                <div className="flex items-center justify-between px-1 pt-1 text-[10px] text-slate-400">
                  <span>
                    {isEn
                      ? 'Enter to send · Shift + Enter for new line'
                      : 'Enter para enviar · Shift + Enter para salto de línea'}
                  </span>
                  {draft.length > 1500 && <span>{draft.length}/2000</span>}
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="w-14 h-14 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-emerald-600 flex items-center justify-center shadow-sm">
                <ChatBubbleLeftRightIcon className="w-7 h-7" />
              </div>
              <h3 className="text-base font-extrabold text-slate-800 dark:text-slate-100">
                {isEn ? 'Select a conversation' : 'Selecciona una conversación'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
                {isEn
                  ? 'Coordinate check-ins, answer questions about stays, and keep all your booking communications protected.'
                  : 'Aquí podrás coordinar llegadas, responder preguntas sobre tus alojamientos y mantener el respaldo de todas tus reservas.'}
              </p>
            </div>
          )}
        </section>

        {/* COLUMNA 3: PANEL DE CONTEXTO (DETALLE DEL ALOJAMIENTO Y RESERVA) */}
        <aside className="hidden xl:flex xl:col-span-3 border-l border-slate-100 dark:border-slate-700 flex-col bg-white dark:bg-slate-800 overflow-y-auto p-4 space-y-4">
          {activeConversation ? (
            <>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                {isEn ? 'Stay details' : 'Detalles de la estadía'}
              </h3>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50/50 dark:bg-slate-900/50">
                <div className="aspect-[16/10] bg-slate-200 dark:bg-slate-700 relative">
                  {activeConversation.property_image ? (
                    <Image
                      src={activeConversation.property_image}
                      alt={activeConversation.property_title}
                      fill
                      sizes="320px"
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs font-bold text-slate-400">
                      {isEn ? 'No photo' : 'Sin foto'}
                    </div>
                  )}
                </div>
                <div className="p-3.5 space-y-2">
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
                    {activeConversation.property_title}
                  </h4>
                  <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                    <MapPinIcon className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span className="truncate">{activeConversation.property_city}</span>
                  </div>
                  <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                    {formatPrice(activeConversation.property_price)}{' '}
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      {isEn ? '/ night' : '/ noche'}
                    </span>
                  </div>
                  <Link
                    href={getLocalizedPropertyPath(activeConversation.property_id, locale)}
                    className="w-full mt-1 py-2 px-3 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>{isEn ? 'View property' : 'Ver alojamiento'}</span>
                    <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {/* Estado de reserva vinculada */}
              <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <CalendarDaysIcon className="w-4 h-4 text-emerald-600" />
                    {isEn ? 'Status' : 'Estado'}
                  </span>
                  <span
                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase ${
                      activeConversation.has_confirmed_booking
                        ? 'bg-emerald-100 text-emerald-800'
                        : activeConversation.booking_status === 'cancelled'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {activeConversation.has_confirmed_booking
                      ? isEn
                        ? 'Confirmed'
                        : 'Confirmada'
                      : activeConversation.booking_status === 'cancelled'
                        ? isEn
                          ? 'Cancelled'
                          : 'Cancelada'
                        : isEn
                          ? 'No booking yet'
                          : 'Sin reserva aún'}
                  </span>
                </div>

                {activeConversation.booking_start_date && activeConversation.booking_end_date ? (
                  <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 pt-1 border-t border-slate-100 dark:border-slate-700">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Check-in</span>
                      <span className="font-bold">
                        {formatDate(activeConversation.booking_start_date)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Check-out</span>
                      <span className="font-bold">
                        {formatDate(activeConversation.booking_end_date)}
                      </span>
                    </div>
                    {activeConversation.booking_total_price !== null && (
                      <div className="flex justify-between pt-1.5 border-t border-slate-100 dark:border-slate-700">
                        <span className="font-bold text-slate-700 dark:text-slate-200">Total</span>
                        <span className="font-black text-emerald-700 dark:text-emerald-400">
                          {formatPrice(activeConversation.booking_total_price)}
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {isHostViewer
                      ? isEn
                        ? 'This guest is inquiring before booking. Replying fast increases your booking rate.'
                        : 'Este huésped está consultando antes de reservar. Responder rápido aumenta tus reservas.'
                      : isEn
                        ? 'When ready, select your dates and confirm your stay from the property page.'
                        : 'Cuando estés listo, puedes seleccionar fechas y confirmar tu estadía desde la ficha del alojamiento.'}
                  </p>
                )}
              </div>

              {/* Tarjeta de buenas prácticas de seguridad */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                  <ShieldCheckIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{isEn ? 'Protected communication' : 'Comunicación protegida'}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isEn
                    ? 'Always keep your conversations and agreements inside EcoBooking to stay protected and supported.'
                    : 'Mantén siempre tus conversaciones y acuerdos dentro de EcoBooking para contar con respaldo ante cualquier novedad o soporte.'}
                </p>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-400 text-center py-8">
              Sin conversación seleccionada
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
