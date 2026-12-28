'use client';

import { useState, useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import type * as LeafletNS from 'leaflet';
import {
  MapPinIcon,
  MapIcon,
  GlobeAltIcon,
  ArrowTopRightOnSquareIcon,
  CheckBadgeIcon,
  PaperAirplaneIcon,
} from '@heroicons/react/24/outline';
import { getCoordinatesForLocation } from '@/app/lib/geolocation';
import {
  createMapTileLayers,
  createEcoPinIcon,
  MapLayerStyle,
} from './map-tiles';
import { useCurrency } from '@/app/ui/currency-context';

interface PropertyMapProps {
  title: string;
  city: string;
  propertyId: string;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export default function PropertyMap({
  title,
  city,
  propertyId,
  address,
  latitude,
  longitude,
}: PropertyMapProps) {
  const hasExactCoords =
    latitude !== null &&
    latitude !== undefined &&
    longitude !== null &&
    longitude !== undefined &&
    Number.isFinite(Number(latitude)) &&
    Number.isFinite(Number(longitude));

  const coords = hasExactCoords
    ? { lat: Number(latitude), lng: Number(longitude) }
    : getCoordinatesForLocation(city, propertyId);

  const initialZoom = hasExactCoords ? 16 : 14;

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const layersRef = useRef<{
    modernLayer: LeafletNS.TileLayer;
    satelliteGroup: LeafletNS.LayerGroup;
  } | null>(null);

  const [mapStyle, setMapStyle] = useState<MapLayerStyle>('modern');
  const { locale } = useCurrency();
  const isEn = locale === 'en';

  useEffect(() => {
    let isMounted = true;

    const initMap = async () => {
      if (!mapContainerRef.current || mapRef.current) return;
      const L = (await import('leaflet')).default;
      if (!isMounted || !mapContainerRef.current) return;

      const map = L.map(mapContainerRef.current, {
        center: [coords.lat, coords.lng],
        zoom: initialZoom,
        zoomControl: true,
        scrollWheelZoom: false,
      });

      const layers = createMapTileLayers(L);
      layers.modernLayer.addTo(map);
      layersRef.current = layers;

      // Halo suave del entorno alrededor del alojamiento
      L.circle([coords.lat, coords.lng], {
        radius: hasExactCoords ? 90 : 280,
        color: '#10b981',
        weight: 1.5,
        fillColor: '#10b981',
        fillOpacity: 0.14,
      }).addTo(map);

      // Marcador personalizado EcoBooking con pulso
      L.marker([coords.lat, coords.lng], {
        icon: createEcoPinIcon(L, true),
      }).addTo(map);

      mapRef.current = map;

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
        layersRef.current = null;
      }
    };
  }, [coords.lat, coords.lng, initialZoom, hasExactCoords]);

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

  const handleRecenter = () => {
    mapRef.current?.setView([coords.lat, coords.lng], initialZoom, { animate: true });
  };

  const directGoogleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`;
  const directionsGoogleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${coords.lat},${coords.lng}`;

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700/80 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              <MapIcon className="w-4 h-4" />
              <span>{isEn ? 'Location & Surroundings' : 'Ubicación y Entorno'}</span>
            </span>
            {hasExactCoords && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold">
                <CheckBadgeIcon className="w-3.5 h-3.5" />
                {isEn ? 'Verified' : 'Verificada'}
              </span>
            )}
          </div>
          <h3 className="text-lg font-extrabold text-slate-800 dark:text-slate-100 truncate">
            {address ? `${address} · ${city}` : `${city}, Colombia`}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {hasExactCoords
              ? isEn
                ? 'Explore the streets, beaches, and surroundings switching between Map and Satellite views.'
                : 'Explora las calles, playas y entorno real cambiando entre vista Mapa y Satélite.'
              : isEn
                ? 'Approximate area of the property. Exact address is shared once your booking is confirmed.'
                : 'Zona aproximada del alojamiento. La dirección exacta se comparte al confirmar la reserva.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={directionsGoogleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
          >
            <PaperAirplaneIcon className="w-3.5 h-3.5 -rotate-45" />
            <span>{isEn ? 'Directions' : 'Cómo llegar'}</span>
          </a>
          <a
            href={directGoogleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
          >
            <span>Google Maps</span>
            <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Contenedor del Mapa Interactivo Moderno */}
      <div className="relative w-full h-80 sm:h-[420px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-inner bg-slate-100 dark:bg-slate-900">
        <div ref={mapContainerRef} className="w-full h-full z-0" />

        {/* Controles flotantes: Mapa / Satélite + Centrar */}
        <div className="absolute top-3 right-3 z-[400] flex items-center gap-2">
          <button
            type="button"
            onClick={handleRecenter}
            title={isEn ? 'Recenter on property' : 'Volver al alojamiento'}
            className="px-2.5 py-1.5 rounded-xl bg-white/95 hover:bg-white backdrop-blur-md border border-slate-200 shadow-md text-[11px] font-bold text-slate-700 hover:text-emerald-700 transition-colors"
          >
            {isEn ? 'Recenter' : 'Centrar'}
          </button>

          <div className="flex items-center bg-white/95 backdrop-blur-md p-1 rounded-xl border border-slate-200 shadow-md text-[11px] font-bold">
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
        </div>

        {/* Tarjeta informativa inferior limpia (sin tapar los controles de zoom) */}
        <div className="absolute bottom-3 left-3 z-[400] max-w-[calc(100%-6rem)] bg-slate-900/90 text-white px-3.5 py-2.5 rounded-2xl backdrop-blur-md shadow-lg border border-white/10 flex items-center gap-2.5 pointer-events-none">
          <div className="w-8 h-8 bg-emerald-500 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm">
            <MapPinIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">{title}</p>
            <p className="text-[10px] text-emerald-300 font-semibold truncate">
              {address || `${city}, Colombia`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
