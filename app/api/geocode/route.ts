import { NextResponse } from 'next/server';

const ALLOWED_MAPS_HOSTS = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'google.com',
  'www.google.com',
  'maps.google.com',
  'google.com.co',
  'www.google.com.co',
]);

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function extractCoordsFromText(text: string): { lat: number; lng: number } | null {
  const decoded = (() => {
    try {
      return decodeURIComponent(text);
    } catch {
      return text;
    }
  })();

  // 1. Priorizar el pin exacto del lugar (!3dLAT!4dLNG) sobre el centro de la vista (@LAT,LNG)
  const pinMatch = decoded.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (pinMatch) {
    const lat = Number(pinMatch[1]);
    const lng = Number(pinMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 2. Formato @lat,lng,zoom
  const atMatch = decoded.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 3. Formato query ?q=lat,lng o ?query=lat,lng o ll=lat,lng
  const queryMatch = decoded.match(/[?&](?:q|query|ll|center)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (queryMatch) {
    const lat = Number(queryMatch[1]);
    const lng = Number(queryMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 4. Coordenadas directas pegadas por el usuario: "11.2056, -74.2256"
  const rawMatch = decoded.trim().match(/^(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)$/);
  if (rawMatch) {
    const lat = Number(rawMatch[1]);
    const lng = Number(rawMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  return null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') || '').trim();
  const mapsUrl = (searchParams.get('mapsUrl') || '').trim();
  const reverseLat = searchParams.get('lat');
  const reverseLng = searchParams.get('lng');

  // Caso 0: Geocodificación inversa (lat, lng -> dirección legible)
  if (reverseLat !== null && reverseLng !== null) {
    const lat = Number(reverseLat);
    const lng = Number(reverseLng);
    if (!isValidLatLng(lat, lng)) {
      return NextResponse.json({ error: 'Coordenadas inválidas.' }, { status: 400 });
    }

    try {
      const revUrl = new URL('https://nominatim.openstreetmap.org/reverse');
      revUrl.searchParams.set('format', 'jsonv2');
      revUrl.searchParams.set('lat', String(lat));
      revUrl.searchParams.set('lon', String(lng));
      revUrl.searchParams.set('zoom', '18');
      revUrl.searchParams.set('addressdetails', '1');

      const res = await fetch(revUrl.toString(), {
        headers: {
          'User-Agent': 'EcoBooking-SantaMarta/1.0',
          'Accept-Language': 'es',
        },
        cache: 'no-store',
      });

      if (!res.ok) {
        return NextResponse.json({ address: '' });
      }

      const data = await res.json();
      const addr = data?.address || {};
      const parts = [
        addr.road ? `${addr.road}${addr.house_number ? ` #${addr.house_number}` : ''}` : null,
        addr.neighbourhood || addr.suburb || addr.quarter || null,
        addr.city || addr.town || addr.village || null,
      ].filter(Boolean);

      return NextResponse.json({
        address: parts.length > 0 ? parts.join(', ') : (data?.display_name || '').split(',').slice(0, 3).join(', '),
      });
    } catch {
      return NextResponse.json({ address: '' });
    }
  }

  // Caso 1: Extraer coordenadas desde un enlace de Google Maps (incluye enlaces cortos maps.app.goo.gl)
  if (mapsUrl) {
    const directCoords = extractCoordsFromText(mapsUrl);
    if (directCoords) {
      return NextResponse.json({ coords: directCoords });
    }

    try {
      const parsed = new URL(mapsUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return NextResponse.json({ error: 'Enlace inválido.' }, { status: 400 });
      }
      if (!ALLOWED_MAPS_HOSTS.has(parsed.hostname.toLowerCase())) {
        return NextResponse.json(
          { error: 'Pega un enlace válido de Google Maps (google.com/maps o maps.app.goo.gl).' },
          { status: 400 }
        );
      }

      const res = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'User-Agent': 'EcoBooking-SantaMarta/1.0',
        },
      });

      const resolvedCoords = extractCoordsFromText(res.url);
      if (resolvedCoords) {
        return NextResponse.json({ coords: resolvedCoords });
      }

      const html = await res.text();
      const bodyCoords = extractCoordsFromText(html.slice(0, 60000));
      if (bodyCoords) {
        return NextResponse.json({ coords: bodyCoords });
      }

      return NextResponse.json(
        { error: 'No se encontraron coordenadas en ese enlace de Google Maps.' },
        { status: 404 }
      );
    } catch {
      return NextResponse.json(
        { error: 'No se pudo procesar el enlace de Google Maps.' },
        { status: 400 }
      );
    }
  }

  // Caso 2: Búsqueda combinada multi-proveedor (Nominatim + Photon + ArcGIS) sesgada a Colombia / ciudad
  if (query.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const cityBias = (searchParams.get('city') || '').trim();
  const queryWithCity =
    cityBias && !query.toLowerCase().includes(cityBias.toLowerCase())
      ? `${query}, ${cityBias}`
      : query;

  type GeoItem = {
    displayName: string;
    lat: number;
    lng: number;
    city: string;
    source: string;
  };

  const fetchNominatim = async (searchText: string): Promise<GeoItem[]> => {
    try {
      const nominatimUrl = new URL('https://nominatim.openstreetmap.org/search');
      nominatimUrl.searchParams.set('format', 'jsonv2');
      nominatimUrl.searchParams.set('addressdetails', '1');
      nominatimUrl.searchParams.set('limit', '5');
      nominatimUrl.searchParams.set('countrycodes', 'co');
      nominatimUrl.searchParams.set('q', searchText);

      const res = await fetch(nominatimUrl.toString(), {
        headers: {
          'User-Agent': 'EcoBooking-SantaMarta/1.0',
          'Accept-Language': 'es',
        },
        cache: 'no-store',
      });
      if (!res.ok) return [];
      const data: Array<{
        display_name: string;
        lat: string;
        lon: string;
        address?: {
          city?: string;
          town?: string;
          village?: string;
          suburb?: string;
          neighbourhood?: string;
        };
      }> = await res.json();

      return data
        .map((item) => ({
          displayName: item.display_name,
          lat: Number(item.lat),
          lng: Number(item.lon),
          city:
            item.address?.suburb ||
            item.address?.neighbourhood ||
            item.address?.city ||
            item.address?.town ||
            item.address?.village ||
            '',
          source: 'nominatim',
        }))
        .filter((r) => isValidLatLng(r.lat, r.lng));
    } catch {
      return [];
    }
  };

  const fetchPhoton = async (searchText: string): Promise<GeoItem[]> => {
    try {
      const photonUrl = new URL('https://photon.komoot.io/api/');
      photonUrl.searchParams.set('q', searchText);
      photonUrl.searchParams.set('limit', '6');
      photonUrl.searchParams.set('lat', '11.2408');
      photonUrl.searchParams.set('lon', '-74.199');

      const res = await fetch(photonUrl.toString(), {
        headers: { 'User-Agent': 'EcoBooking-SantaMarta/1.0' },
        cache: 'no-store',
      });
      if (!res.ok) return [];
      const data = await res.json();
      const features: any[] = Array.isArray(data?.features) ? data.features : [];

      return features
        .filter((f) => {
          const cc = String(f?.properties?.countrycode || '').toUpperCase();
          return !cc || cc === 'CO';
        })
        .map((f) => {
          const coords = f?.geometry?.coordinates || [];
          const p = f?.properties || {};
          const parts = [p.name, p.street, p.district || p.locality, p.city, p.state].filter(Boolean);
          return {
            displayName: parts.join(', '),
            lat: Number(coords[1]),
            lng: Number(coords[0]),
            city: String(p.city || p.district || ''),
            source: 'photon',
          };
        })
        .filter((r) => r.displayName && isValidLatLng(r.lat, r.lng));
    } catch {
      return [];
    }
  };

  const fetchArcGis = async (searchText: string): Promise<GeoItem[]> => {
    try {
      const arcUrl = new URL(
        'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates'
      );
      arcUrl.searchParams.set('SingleLine', searchText);
      arcUrl.searchParams.set('countryCode', 'COL');
      arcUrl.searchParams.set('location', '-74.199,11.2408');
      arcUrl.searchParams.set('outFields', 'PlaceName,Place_addr,City');
      arcUrl.searchParams.set('maxLocations', '5');
      arcUrl.searchParams.set('f', 'json');

      const res = await fetch(arcUrl.toString(), { cache: 'no-store' });
      if (!res.ok) return [];
      const data = await res.json();
      const candidates: any[] = Array.isArray(data?.candidates) ? data.candidates : [];

      return candidates
        .filter((c) => (Number(c?.score) || 0) >= 65)
        .map((c) => {
          const placeName = c?.attributes?.PlaceName || '';
          const placeAddr = c?.attributes?.Place_addr || '';
          const label =
            placeName && placeAddr && !placeAddr.toLowerCase().includes(placeName.toLowerCase())
              ? `${placeName} — ${placeAddr}`
              : c.address || placeAddr || placeName;
          return {
            displayName: String(label),
            lat: Number(c?.location?.y),
            lng: Number(c?.location?.x),
            city: String(c?.attributes?.City || ''),
            source: 'arcgis',
          };
        })
        .filter((r) => r.displayName && isValidLatLng(r.lat, r.lng));
    } catch {
      return [];
    }
  };

  try {
    const [nomExact, nomCity, photonRes, arcRes] = await Promise.all([
      fetchNominatim(query),
      queryWithCity !== query ? fetchNominatim(queryWithCity) : Promise.resolve([]),
      fetchPhoton(queryWithCity),
      fetchArcGis(queryWithCity),
    ]);

    const combined = [...nomCity, ...nomExact, ...photonRes, ...arcRes];
    const deduped: GeoItem[] = [];

    for (const item of combined) {
      const isDuplicate = deduped.some(
        (existing) =>
          Math.abs(existing.lat - item.lat) < 0.0012 &&
          Math.abs(existing.lng - item.lng) < 0.0012
      );
      if (!isDuplicate) {
        deduped.push(item);
      }
      if (deduped.length >= 6) break;
    }

    return NextResponse.json({ results: deduped });
  } catch (error) {
    console.error('Error en geocodificación:', error);
    return NextResponse.json({ results: [] });
  }
}
