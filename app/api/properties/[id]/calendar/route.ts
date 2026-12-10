import { NextResponse } from 'next/server';
import { fetchPropertyPricingBundle } from '@/app/lib/data';

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const bundle = await fetchPropertyPricingBundle(params.id);
    if (!bundle) {
      return NextResponse.json(
        { error: 'Alojamiento no encontrado.' },
        { status: 404 }
      );
    }

    return NextResponse.json(bundle, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Error en GET /api/properties/[id]/calendar:', error);
    return NextResponse.json(
      { error: 'No se pudo cargar el calendario de precios.' },
      { status: 500 }
    );
  }
}
