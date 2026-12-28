'use client';

import { useState, useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import { useCurrency } from '@/app/ui/currency-context';
import type * as LeafletNS from 'leaflet';
import {
  MapPinIcon,
  MagnifyingGlassIcon,
  LinkIcon,
  ArrowTopRightOnSquareIcon,
  GlobeAltIcon,
  MapIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import {
  createMapTileLayers,
  createEcoPinIcon,
  MapLayerStyle,
} from './map-tiles';

const QUICK_ZONES = [
  { label: 'Santa Marta', lat: 11.2408, lng: -74.199 },
  { label: 'El Rodadero', lat: 11.2056, lng: -74.2256 },
  { label: 'Bello Horizonte', lat: 11.1528, lng: -74.2347 },
  { label: 'Pozos Colorados', lat: 11.1683, lng: -74.2325 },
  { label: 'Minca', lat: 11.1444, lng: -74.1172 },
  { label: 'Taganga', lat: 11.2678, lng: -74.1906 },
  { label: 'Tayrona', lat: 11.3142, lng: -74.0247 },
];

interface GeocodeResult {
  displayName: string;
  lat: number;
  lng: number;
  city: string;
}

interface LocationPickerProps {
  latitude: number | null;
  longitude: number | null;
  address: string;
  city?: string;
  onChange: (coords: { lat: number; lng: number }) => void;
  onAddressChange: (address: string) => void;
}

export default function LocationPicker({
  latitude,
  longitude,
  address,
  city,
  onChange,
  onAddressChange,
}: LocationPickerProps) {
  const defaultLat = latitude ?? 11.2408;
  const defaultLng = longitude ?? -74.199;

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const markerRef = useRef<LeafletNS.Marker | null>(null);
  const layersRef = useRef<{
    modernLayer: LeafletNS.TileLayer;
    satelliteGroup: LeafletNS.LayerGroup;
  } | null>(null);

  const onChangeRef = useRef(onChange);
  const addressRef = useRef(address);
  const onAddressChangeRef = useRef(onAddressChange);
  const initialMapConfigRef = useRef({
    lat: defaultLat,
    lng: defaultLng,
    hasCoords: latitude !== null && longitude !== null,
  });

  useEffect(() => {
    onChangeRef.current = onChange;
    addressRef.current = address;
    onAddressChangeRef.current = onAddressChange;
  }, [onChange, address, onAddressChange]);

  const [mapStyle, setMapStyle] = useState<MapLayerStyle>('modern');
  const { locale } = useCurrency();
  const isEn = locale === 'en';
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [lastSearchedQuery, setLastSearchedQuery] = useState('');

  const [mapsLinkInput, setMapsLinkInput] = useState('');
  const [mapsLinkError, setMapsLinkError] = useState('');
  const [isParsingLink, setIsParsingLink] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isDetectingAddress, setIsDetectingAddress] = useState(false);

  const detectAddressFromCoords = async (lat: number, lng: number, forceOverwrite = false) => {
    if (!forceOverwrite && addressRef.current.trim()) return;
    setIsDetectingAddress(true);
    try {
      const res = await fetch(`/api/geocode?lat=${lat}&lng=${lng}`);
      const data = await res.json();
      if (data?.address) {
        onAddressChangeRef.current(data.address);
      }
    } catch {
      // Ignorar errores silenciosamente
    } finally {
      setIsDetectingAddress(false);
    }
  };

  // Inicializar mapa interactivo moderno solo en el cliente
  useEffect(() => {
    let isMounted = true;

    const initMap = async () => {
      if (!mapContainerRef.current || mapRef.current) return;
      const L = (await import('leaflet')).default;
      if (!isMounted || !mapContainerRef.current) return;

      const { lat: initLat, lng: initLng, hasCoords } = initialMapConfigRef.current;

      const map = L.map(mapContainerRef.current, {
        center: [initLat, initLng],
        zoom: hasCoords ? 16 : 13,
        zoomControl: true,
      });

      const layers = createMapTileLayers(L);
      layers.modernLayer.addTo(map);
      layersRef.current = layers;

      const marker = L.marker([initLat, initLng], {
        draggable: true,
        icon: createEcoPinIcon(L, true),
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        const lat = Number(pos.lat.toFixed(6));
        const lng = Number(pos.lng.toFixed(6));
        onChangeRef.current({ lat, lng });
        detectAddressFromCoords(lat, lng, false);
      });

      map.on('click', (e: LeafletNS.LeafletMouseEvent) => {
        const lat = Number(e.latlng.lat.toFixed(6));
        const lng = Number(e.latlng.lng.toFixed(6));
        marker.setLatLng([lat, lng]);
        onChangeRef.current({ lat, lng });
        detectAddressFromCoords(lat, lng, false);
      });

      mapRef.current = map;
      markerRef.current = marker;

      setTimeout(() => {
        if (isMounted) map.invalidateSize();
      }, 220);
    };

    initMap();

    return () => {
      isMounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
        layersRef.current = null;
      }
    };
  }, []);

  // Cambiar entre capa Moderna y Satélite al instante
  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers) return;

    if (mapStyle === 'satellite') {
      if (map.hasLayer(layers.modernLayer)) map.removeLayer(layers.modernLayer);
      if (!map.hasLayer(layers.satelliteGroup)) layers.satelliteGroup.addTo(map);
    } else {
      if (map.hasLayer(layers.satelliteGroup)) map.removeLayer(layers.satelliteGroup);
      if (!map.hasLayer(layers.modernLayer)) layers.modernLayer.addTo(map);
    }
  }, [mapStyle]);

  // Sincronizar pin cuando cambian coordenadas externamente
  useEffect(() => {
    if (latitude === null || longitude === null) return;
    if (markerRef.current && mapRef.current) {
      const current = markerRef.current.getLatLng();
      if (
        Math.abs(current.lat - latitude) > 0.00001 ||
        Math.abs(current.lng - longitude) > 0.00001
      ) {
        markerRef.current.setLatLng([latitude, longitude]);
        mapRef.current.setView([latitude, longitude], Math.max(mapRef.current.getZoom(), 16), {
          animate: true,
        });
      }
    }
  }, [latitude, longitude]);

  const selectPoint = (lat: number, lng: number, newAddress?: string, autoDetect = false) => {
    const cleanLat = Number(lat.toFixed(6));
    const cleanLng = Number(lng.toFixed(6));
    onChange({ lat: cleanLat, lng: cleanLng });
    if (newAddress) {
      onAddressChange(newAddress);
    } else if (autoDetect) {
      detectAddressFromCoords(cleanLat, cleanLng, false);
    }
    if (markerRef.current && mapRef.current) {
      markerRef.current.setLatLng([cleanLat, cleanLng]);
      mapRef.current.setView([cleanLat, cleanLng], 16, { animate: true });
    }
  };

  const handleSearchAddress = async () => {
    const q = searchQuery.trim();
    if (q.length < 2) return;

    setIsSearching(true);
    setHasSearched(false);
    setLastSearchedQuery(q);
    setMapsLinkError('');
    try {
      const params = new URLSearchParams({ q });
      if (city?.trim()) {
        params.set('city', city.trim());
      }
      const res = await fetch(`/api/geocode?${params.toString()}`);
      const data = await res.json();
      setSearchResults(Array.isArray(data?.results) ? data.results : []);
      setHasSearched(true);
    } catch {
      setSearchResults([]);
      setHasSearched(true);
    } finally {
      setIsSearching(false);
    }
  };

  const handleParseMapsLink = async () => {
    const raw = mapsLinkInput.trim();
    if (!raw) return;

    setIsParsingLink(true);
    setMapsLinkError('');
    try {
      const res = await fetch(`/api/geocode?mapsUrl=${encodeURIComponent(raw)}`);
      const data = await res.json();
      if (!res.ok || !data?.coords) {
        setMapsLinkError(data?.error || 'No se pudieron leer coordenadas de ese enlace.');
        return;
      }
      selectPoint(data.coords.lat, data.coords.lng, undefined, true);
      setMapsLinkInput('');
    } catch {
      setMapsLinkError('Error al procesar el enlace de Google Maps.');
    } finally {
      setIsParsingLink(false);
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setMapsLinkError('Tu navegador no soporta geolocalización GPS.');
      return;
    }
    setIsLocating(true);
    setMapsLinkError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        selectPoint(pos.coords.latitude, pos.coords.longitude, undefined, true);
        setIsLocating(false);
      },
      () => {
        setMapsLinkError('No se pudo obtener tu ubicación actual. Revisa los permisos del navegador.');
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const hasExactCoords = latitude !== null && longitude !== null;
  const googleMapsPreviewUrl = `https://www.google.com/maps/search/?api=1&query=${defaultLat},${defaultLng}`;

  return (
    <div className="space-y-3 p-4 rounded-2xl border border-slate-200 bg-slate-50/70">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
            <MapPinIcon className="w-4 h-4 text-emerald-600" />
            <span>{isEn ? 'Exact Map Location' : 'Ubicación Exacta en el Mapa'}</span>
          </label>
          <p className="text-[11px] text-slate-500">
            {isEn ? (
              <>
                Switch to <strong>Satellite</strong> to inspect buildings and beaches, click or drag the green pin.
              </>
            ) : (
              <>
                Cambia a <strong>Satélite</strong> para ver edificios y playas, haz clic o arrastra el pin verde.
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={isLocating}
          className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[11px] font-bold text-slate-700 hover:text-emerald-700 transition-colors shrink-0 shadow-sm"
        >
          {isLocating
            ? isEn
              ? 'Locating...'
              : 'Ubicando...'
            : isEn
              ? '📍 My location'
              : '📍 Mi ubicación'}
        </button>
      </div>

      {/* Buscador de dirección / sector */}
      <div className="space-y-1.5">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (hasSearched) setHasSearched(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSearchAddress();
                }
              }}
              placeholder={
                isEn
                  ? 'Search address, hotel, or neighborhood (e.g. El Rodadero, Pozos Colorados...)'
                  : 'Buscar dirección, hotel o sector (ej. El Rodadero, Pozos Colorados...)'
              }
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>
          <button
            type="button"
            onClick={handleSearchAddress}
            disabled={isSearching || searchQuery.trim().length < 2}
            className="px-3.5 py-2 bg-slate-900 hover:bg-emerald-600 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold transition-colors shrink-0"
          >
            {isSearching ? (isEn ? 'Searching...' : 'Buscando...') : isEn ? 'Search' : 'Buscar'}
          </button>
        </div>

        {searchResults.length > 0 && (
          <ul className="bg-white border border-slate-200 rounded-xl shadow-md divide-y divide-slate-100 max-h-44 overflow-y-auto text-xs">
            {searchResults.map((res, idx) => (
              <li key={`${res.lat}-${res.lng}-${idx}`}>
                <button
                  type="button"
                  onClick={() => {
                    selectPoint(res.lat, res.lng, res.displayName.split(',').slice(0, 2).join(', '));
                    setSearchResults([]);
                    setSearchQuery('');
                    setHasSearched(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-emerald-50 text-slate-700 transition-colors line-clamp-2"
                >
                  📍 {res.displayName}
                </button>
              </li>
            ))}
          </ul>
        )}

        {hasSearched && !isSearching && lastSearchedQuery && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50/90 border border-amber-200/80 text-[11px] text-amber-900">
            <span>
              {searchResults.length === 0
                ? `No encontramos "${lastSearchedQuery}" en el buscador rápido.`
                : '¿No ves el edificio o hotel exacto?'}
            </span>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                city ? `${lastSearchedQuery}, ${city}, Colombia` : `${lastSearchedQuery}, Colombia`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-extrabold text-emerald-700 hover:underline shrink-0"
            >
              <span>Buscar en Google Maps y copiar enlace</span>
              <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </div>

      {/* Pegar enlace de Google Maps */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <LinkIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={mapsLinkInput}
            onChange={(e) => setMapsLinkInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleParseMapsLink();
              }
            }}
            placeholder={
              isEn
                ? 'Or paste a Google Maps link (e.g. https://maps.app.goo.gl/...)'
                : 'O pega un enlace de Google Maps (ej. https://maps.app.goo.gl/...)'
            }
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
          />
        </div>
        <button
          type="button"
          onClick={handleParseMapsLink}
          disabled={isParsingLink || !mapsLinkInput.trim()}
          className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold transition-colors shrink-0"
        >
          {isParsingLink ? '...' : isEn ? 'Use link' : 'Usar enlace'}
        </button>
      </div>

      {mapsLinkError && (
        <p className="text-[11px] font-semibold text-rose-600">{mapsLinkError}</p>
      )}

      {/* Accesos rápidos de zonas populares */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_ZONES.map((zone) => (
          <button
            key={zone.label}
            type="button"
            onClick={() => selectPoint(zone.lat, zone.lng)}
            className="px-2.5 py-1 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[10px] font-bold text-slate-600 hover:text-emerald-700 transition-colors"
          >
            {zone.label}
          </button>
        ))}
      </div>

      {/* Contenedor del Mapa Moderno + Selector Mapa / Satélite */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100">
        <div ref={mapContainerRef} className="w-full h-64 sm:h-72 z-0" />

        {/* Selector de estilo Mapa / Satélite */}
        <div className="absolute top-3 right-3 z-[400] flex items-center bg-white/95 backdrop-blur-md p-1 rounded-xl border border-slate-200 shadow-md text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setMapStyle('modern')}
            className={`px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all ${
              mapStyle === 'modern'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>{isEn ? 'Map' : 'Mapa'}</span>
          </button>
          <button
            type="button"
            onClick={() => setMapStyle('satellite')}
            className={`px-2.5 py-1 rounded-lg flex items-center gap-1 transition-all ${
              mapStyle === 'satellite'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GlobeAltIcon className="w-3.5 h-3.5" />
            <span>{isEn ? 'Satellite' : 'Satélite'}</span>
          </button>
        </div>

        {/* Guía flotante inferior */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] bg-slate-900/80 text-white text-[10px] font-semibold px-2.5 py-1 rounded-full backdrop-blur-md">
          {isEn ? 'Tap the map or drag the green pin' : 'Toca el mapa o arrastra el pin verde'}
        </div>
      </div>

      {/* Dirección de referencia y coordenadas */}
      <div className="space-y-2.5 pt-1">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-[11px] font-bold text-slate-600">
              {isEn ? 'Address or landmark (optional)' : 'Dirección o referencia (opcional)'}
            </label>
            {hasExactCoords && (
              <button
                type="button"
                disabled={isDetectingAddress}
                onClick={() => detectAddressFromCoords(latitude, longitude, true)}
                className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:text-emerald-800"
              >
                <SparklesIcon className="w-3 h-3" />
                <span>
                  {isDetectingAddress
                    ? isEn
                      ? 'Detecting...'
                      : 'Detectando...'
                    : isEn
                      ? 'Detect from pin'
                      : 'Detectar del pin'}
                </span>
              </button>
            )}
          </div>
          <input
            type="text"
            value={address}
            onChange={(e) => onAddressChange(e.target.value)}
            placeholder={
              isEn
                ? 'E.g. Carrera 2 #14-20, Ocean View Building, El Rodadero'
                : 'Ej. Carrera 2 #14-20, Edificio Vista Mar, El Rodadero'
            }
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2">
          <div className="text-[11px] text-slate-600">
            {hasExactCoords ? (
              <span>
                {isEn ? 'Pinned location:' : 'Ubicación fijada:'}{' '}
                <strong className="text-slate-800">
                  {latitude.toFixed(5)}, {longitude.toFixed(5)}
                </strong>
              </span>
            ) : (
              <span className="text-amber-700 font-medium">
                {isEn
                  ? 'Tap the map to save the exact location of the property.'
                  : 'Toca el mapa para guardar la ubicación exacta del alojamiento.'}
              </span>
            )}
          </div>
          <a
            href={googleMapsPreviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800 shrink-0"
          >
            <span>{isEn ? 'Open in Google Maps' : 'Abrir en Google Maps'}</span>
            <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
