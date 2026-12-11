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

  // Caso 2: Búsqueda de dirección / lugar usando OpenStreetMap Nominatim (sesgado a Colombia)
  if (query.length < 3) {
    return NextResponse.json({ results: [] });
  }

  try {
    const nominatimUrl = new URL('https://nominatim.openstreetmap.org/search');
    nominatimUrl.searchParams.set('format', 'jsonv2');
    nominatimUrl.searchParams.set('addressdetails', '1');
    nominatimUrl.searchParams.set('limit', '5');
    nominatimUrl.searchParams.set('countrycodes', 'co');
    nominatimUrl.searchParams.set('q', query);

    const res = await fetch(nominatimUrl.toString(), {
      headers: {
        'User-Agent': 'EcoBooking-SantaMarta/1.0',
        'Accept-Language': 'es',
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json({ results: [] });
    }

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

    const results = data
      .map((item) => {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        const city =
          item.address?.suburb ||
          item.address?.neighbourhood ||
          item.address?.city ||
          item.address?.town ||
          item.address?.village ||
          '';
        return {
          displayName: item.display_name,
          lat,
          lng,
          city,
        };
      })
      .filter((r) => isValidLatLng(r.lat, r.lng));

    return NextResponse.json({ results });
  } catch (error) {
    console.error('Error en geocodificación:', error);
    return NextResponse.json({ results: [] });
  }
}
