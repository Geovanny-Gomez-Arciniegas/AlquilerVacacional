'use client';

import { useState, useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import type * as LeafletNS from 'leaflet';
import {
  MapPinIcon,
  MagnifyingGlassIcon,
  LinkIcon,
  ArrowTopRightOnSquareIcon,
} from '@heroicons/react/24/outline';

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
  onChange,
  onAddressChange,
}: LocationPickerProps) {
  const defaultLat = latitude ?? 11.2408;
  const defaultLng = longitude ?? -74.199;

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const markerRef = useRef<LeafletNS.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const [mapsLinkInput, setMapsLinkInput] = useState('');
  const [mapsLinkError, setMapsLinkError] = useState('');
  const [isParsingLink, setIsParsingLink] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  // Inicializar mapa interactivo de Leaflet solo en el cliente
  useEffect(() => {
    let isMounted = true;

    const initMap = async () => {
      if (!mapContainerRef.current || mapRef.current) return;
      const L = (await import('leaflet')).default;
      if (!isMounted || !mapContainerRef.current) return;

      const map = L.map(mapContainerRef.current, {
        center: [defaultLat, defaultLng],
        zoom: latitude !== null && longitude !== null ? 15 : 12,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 19,
      }).addTo(map);

      const pinIcon = L.divIcon({
        className: 'ecobooking-map-pin',
        html: `<div style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;transform:translate(-50%,-100%);">
          <div style="width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#059669;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;">
            <div style="width:8px;height:8px;border-radius:50%;background:#ffffff;"></div>
          </div>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([defaultLat, defaultLng], {
        draggable: true,
        icon: pinIcon,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onChangeRef.current({
          lat: Number(pos.lat.toFixed(6)),
          lng: Number(pos.lng.toFixed(6)),
        });
      });

      map.on('click', (e: LeafletNS.LeafletMouseEvent) => {
        const { lat, lng } = e.latlng;
        marker.setLatLng([lat, lng]);
        onChangeRef.current({
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
        });
      });

      mapRef.current = map;
      markerRef.current = marker;

      // Ajustar tamaño después de que termine la animación del modal
      setTimeout(() => {
        if (isMounted) map.invalidateSize();
      }, 200);
    };

    initMap();

    return () => {
      isMounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  // Sincronizar posición del pin cuando cambian lat/lng desde botones, buscador o enlace
  useEffect(() => {
    if (latitude === null || longitude === null) return;
    if (markerRef.current && mapRef.current) {
      const current = markerRef.current.getLatLng();
      if (
        Math.abs(current.lat - latitude) > 0.00001 ||
        Math.abs(current.lng - longitude) > 0.00001
      ) {
        markerRef.current.setLatLng([latitude, longitude]);
        mapRef.current.setView([latitude, longitude], Math.max(mapRef.current.getZoom(), 15), {
          animate: true,
        });
      }
    }
  }, [latitude, longitude]);

  const selectPoint = (lat: number, lng: number, newAddress?: string) => {
    const cleanLat = Number(lat.toFixed(6));
    const cleanLng = Number(lng.toFixed(6));
    onChange({ lat: cleanLat, lng: cleanLng });
    if (newAddress) {
      onAddressChange(newAddress);
    }
    if (markerRef.current && mapRef.current) {
      markerRef.current.setLatLng([cleanLat, cleanLng]);
      mapRef.current.setView([cleanLat, cleanLng], 15, { animate: true });
    }
  };

  const handleSearchAddress = async () => {
    const q = searchQuery.trim();
    if (q.length < 3) return;

    setIsSearching(true);
    setMapsLinkError('');
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setSearchResults(Array.isArray(data?.results) ? data.results : []);
    } catch {
      setSearchResults([]);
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
      selectPoint(data.coords.lat, data.coords.lng);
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
        selectPoint(pos.coords.latitude, pos.coords.longitude);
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
          <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
            <MapPinIcon className="w-4 h-4 text-emerald-600" />
            <span>Ubicación en Google Maps</span>
          </label>
          <p className="text-[11px] text-slate-500">
            Haz clic en el mapa, arrastra el marcador, busca la dirección o pega un enlace de Google Maps.
          </p>
        </div>

        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={isLocating}
          className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[11px] font-bold text-slate-700 hover:text-emerald-700 transition-colors shrink-0"
        >
          {isLocating ? 'Ubicando...' : '📍 Mi ubicación'}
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
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSearchAddress();
                }
              }}
              placeholder="Buscar dirección o sector (ej. El Rodadero, Carrera 2 Santa Marta...)"
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>
          <button
            type="button"
            onClick={handleSearchAddress}
            disabled={isSearching || searchQuery.trim().length < 3}
            className="px-3.5 py-2 bg-slate-900 hover:bg-emerald-600 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold transition-colors shrink-0"
          >
            {isSearching ? '...' : 'Buscar'}
          </button>
        </div>

        {searchResults.length > 0 && (
          <ul className="bg-white border border-slate-200 rounded-xl shadow-md divide-y divide-slate-100 max-h-40 overflow-y-auto text-xs">
            {searchResults.map((res, idx) => (
              <li key={`${res.lat}-${res.lng}-${idx}`}>
                <button
                  type="button"
                  onClick={() => {
                    selectPoint(res.lat, res.lng, res.displayName.split(',').slice(0, 2).join(', '));
                    setSearchResults([]);
                    setSearchQuery('');
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-emerald-50 text-slate-700 transition-colors line-clamp-2"
                >
                  📍 {res.displayName}
                </button>
              </li>
            ))}
          </ul>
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
            placeholder="O pega un enlace de Google Maps (ej. https://maps.app.goo.gl/...)"
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
          />
        </div>
        <button
          type="button"
          onClick={handleParseMapsLink}
          disabled={isParsingLink || !mapsLinkInput.trim()}
          className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold transition-colors shrink-0"
        >
          {isParsingLink ? '...' : 'Usar enlace'}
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

      {/* Mapa interactivo (Leaflet) */}
      <div
        ref={mapContainerRef}
        className="w-full h-56 sm:h-64 rounded-2xl overflow-hidden border border-slate-200 shadow-inner bg-slate-100 z-0"
      />

      {/* Dirección de referencia y coordenadas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Dirección o referencia (opcional)
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => onAddressChange(e.target.value)}
            placeholder="Ej. Carrera 2 #14-20, Edificio Vista Mar, El Rodadero"
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center justify-between gap-2 sm:col-span-2 bg-white border border-slate-200 rounded-xl px-3 py-2">
          <div className="text-[11px] text-slate-600">
            {hasExactCoords ? (
              <span>
                Coordenadas guardadas:{' '}
                <strong className="text-slate-800">
                  {latitude.toFixed(5)}, {longitude.toFixed(5)}
                </strong>
              </span>
            ) : (
              <span className="text-amber-700 font-medium">
                Toca el mapa para fijar la ubicación exacta del alojamiento.
              </span>
            )}
          </div>
          <a
            href={googleMapsPreviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800 shrink-0"
          >
            <span>Ver en Google Maps</span>
            <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
