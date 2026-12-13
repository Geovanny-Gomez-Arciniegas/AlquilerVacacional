import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { ensureDynamicPricingSchema } from '@/app/lib/pricing-schema';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: propertyId } = await params;
    if (!propertyId) {
      return NextResponse.json({ error: 'ID de propiedad requerido' }, { status: 400 });
    }

    await ensureDynamicPricingSchema();

    const imagesResult = await sql`
      SELECT url, is_primary, display_order
      FROM images
      WHERE property_id = ${propertyId}
      ORDER BY is_primary DESC, display_order ASC, created_at ASC
    `;

    return NextResponse.json(imagesResult.rows, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Error fetching property images:', error);
    return NextResponse.json(
      { error: 'Error al consultar imágenes de la propiedad' },
      { status: 500 }
    );
  }
}
