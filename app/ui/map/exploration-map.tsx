'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import 'leaflet/dist/leaflet.css';
import type * as LeafletNS from 'leaflet';
import { PropertyWithPrimaryImage } from '@/app/lib/definitions';
import { getCoordinatesForLocation } from '@/app/lib/geolocation';
import {
  XMarkIcon,
  SparklesIcon,
  ArrowRightIcon,
  MapIcon,
  GlobeAltIcon,
} from '@heroicons/react/24/outline';
import { createMapTileLayers, MapLayerStyle } from './map-tiles';
import { useCurrency } from '@/app/ui/currency-context';
import {
  getLocalizedPropertyPath,
  getLocalizedPropertyText,
  translateCategoryLabel,
} from '@/app/lib/i18n';

interface ExplorationMapProps {
  properties: PropertyWithPrimaryImage[];
}

function formatShortCOP(val: number): string {
  if (val >= 1000000) {
    const m = val / 1000000;
    return `$${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1000) {
    return `$${Math.round(val / 1000)}k`;
  }
  return `$${val}`;
}

export default function ExplorationMap({ properties }: ExplorationMapProps) {
  const [selectedProperty, setSelectedProperty] = useState<PropertyWithPrimaryImage | null>(
    properties.length > 0 ? properties[0] : null
  );
  const [mapStyle, setMapStyle] = useState<MapLayerStyle>('modern');
  const [mapReady, setMapReady] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const markersLayerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const layersRef = useRef<{
    modernLayer: LeafletNS.TileLayer;
    satelliteGroup: LeafletNS.LayerGroup;
  } | null>(null);

  const propertiesWithCoords = useMemo(
    () =>
      properties.map((prop) => {
        const hasExact =
          prop.latitude !== null &&
          prop.latitude !== undefined &&
          prop.longitude !== null &&
          prop.longitude !== undefined &&
          Number.isFinite(Number(prop.latitude)) &&
          Number.isFinite(Number(prop.longitude));

        const coords = hasExact
          ? { lat: Number(prop.latitude), lng: Number(prop.longitude) }
          : getCoordinatesForLocation(prop.city, prop.id);

        return { prop, coords };
      }),
    [properties]
  );

  const { locale, formatPrice } = useCurrency();
  const isEn = locale === 'en';

  // Inicializar mapa interactivo
  useEffect(() => {
    let isMounted = true;

    const initMap = async () => {
      if (!mapContainerRef.current || mapRef.current) return;
      const L = (await import('leaflet')).default;
      if (!isMounted || !mapContainerRef.current) return;

      const map = L.map(mapContainerRef.current, {
        center: [11.2408, -74.199],
        zoom: 12,
        zoomControl: true,
      });

      const layers = createMapTileLayers(L);
      layers.modernLayer.addTo(map);
      layersRef.current = layers;

      const markersLayer = L.layerGroup().addTo(map);
      markersLayerRef.current = markersLayer;
      mapRef.current = map;
      setMapReady(true);

      setTimeout(() => {
        if (isMounted) map.invalidateSize();
      }, 200);
    };

    initMap();

    return () => {
      isMounted = false;
      setMapReady(false);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markersLayerRef.current = null;
        layersRef.current = null;
      }
    };
  }, []);

  // Cambiar capa Mapa / Satélite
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

  // Renderizar pines de precio reales en sus coordenadas
  useEffect(() => {
    let isCancelled = false;

    const renderMarkers = async () => {
      const map = mapRef.current;
      const markersLayer = markersLayerRef.current;
      if (!map || !markersLayer) return;

      const L = (await import('leaflet')).default;
      if (isCancelled) return;

      markersLayer.clearLayers();
      const boundsPoints: Array<[number, number]> = [];

      propertiesWithCoords.forEach(({ prop, coords }) => {
        const isSelected = selectedProperty?.id === prop.id;
        boundsPoints.push([coords.lat, coords.lng]);

        const pricePill = L.divIcon({
          className: 'ecobooking-price-pill',
          html: `<div style="transform:translate(-50%,-50%);padding:5px 10px;border-radius:9999px;font-size:11px;font-weight:800;white-space:nowrap;cursor:pointer;transition:all 150ms;box-shadow:0 4px 12px rgba(15,23,42,0.22);border:2px solid ${
            isSelected ? '#34d399' : '#ffffff'
          };background:${isSelected ? '#059669' : '#0f172a'};color:#ffffff;">
            ${formatShortCOP(Number(prop.price_per_night) || 0)}
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const marker = L.marker([coords.lat, coords.lng], {
          icon: pricePill,
          zIndexOffset: isSelected ? 1000 : 0,
        });

        marker.on('click', () => {
          setSelectedProperty(prop);
          map.setView([coords.lat, coords.lng], Math.max(map.getZoom(), 14), { animate: true });
        });

        marker.addTo(markersLayer);
      });

      if (boundsPoints.length > 1 && !selectedProperty) {
        map.fitBounds(boundsPoints, { padding: [50, 50], maxZoom: 14 });
      }
    };

    renderMarkers();

    return () => {
      isCancelled = true;
    };
  }, [mapReady, propertiesWithCoords, selectedProperty]);

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <div className="relative w-full h-[560px] sm:h-[600px] rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-lg bg-slate-100 dark:bg-slate-900">
        {/* Mapa interactivo real */}
        <div ref={mapContainerRef} className="w-full h-full z-0" />

        {/* Header Flotante */}
        <div className="absolute top-4 left-14 z-[400] bg-slate-900/90 text-white px-4 py-2 rounded-2xl backdrop-blur-md border border-white/10 shadow-md inline-flex items-center gap-2 pointer-events-none">
          <SparklesIcon className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-bold">
            {properties.length}{' '}
            {isEn
              ? properties.length === 1
                ? 'stay on map'
                : 'stays on map'
              : properties.length === 1
                ? 'alojamiento en el mapa'
                : 'alojamientos en el mapa'}
          </span>
        </div>

        {/* Selector Mapa / Satélite */}
        <div className="absolute top-4 right-4 z-[400] flex items-center bg-white/95 backdrop-blur-md p-1 rounded-xl border border-slate-200 shadow-md text-[11px] font-bold">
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

        {/* Tarjeta de Vista Previa Emergente del Alojamiento Seleccionado */}
        {selectedProperty && (
          <div className="absolute bottom-5 left-4 right-4 z-[400] max-w-sm mx-auto bg-white/95 dark:bg-slate-800/95 backdrop-blur-md rounded-3xl p-4 shadow-2xl border border-slate-200 dark:border-slate-700 flex gap-4 items-center animate-in slide-in-from-bottom-4 duration-200">
            <div className="relative w-24 h-24 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-700 shrink-0">
              <Image
                src={selectedProperty.image_url || '/og-ecobooking.jpg'}
                alt={getLocalizedPropertyText(selectedProperty, locale).title}
                fill
                sizes="96px"
                className="object-cover"
                unoptimized
              />
              <span className="absolute top-1 left-1 bg-emerald-600 text-white text-[8px] font-extrabold px-1.5 py-0.5 rounded-md">
                {translateCategoryLabel(selectedProperty.category, locale)}
              </span>
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex justify-between items-start">
                <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate pr-2">
                  {getLocalizedPropertyText(selectedProperty, locale).title}
                </h4>
                <button
                  type="button"
                  onClick={() => setSelectedProperty(null)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                >
                  <XMarkIcon className="w-4 h-4" />
                </button>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
                📍 {selectedProperty.address || selectedProperty.city}
              </p>

              <div className="pt-1 flex items-center justify-between">
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">
                    {isEn ? 'Night' : 'Noche'}
                  </span>
                  <span className="text-xs font-black text-slate-900 dark:text-slate-100">
                    {formatPrice(Number(selectedProperty.price_per_night) || 0)}
                  </span>
                </div>

                <Link
                  href={getLocalizedPropertyPath(selectedProperty.id, locale)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-xl flex items-center gap-1 transition-all shadow-sm"
                >
                  <span>{isEn ? 'View' : 'Ver'}</span>
                  <ArrowRightIcon className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
