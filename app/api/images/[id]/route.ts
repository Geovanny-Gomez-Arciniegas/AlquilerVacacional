import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_IMAGE_TYPES = new Set([
  'image/webp',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/avif',
]);

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!id || !UUID_REGEX.test(id)) {
    return NextResponse.json({ error: 'ID de imagen inválido.' }, { status: 400 });
  }

  try {
    const result = await sql`
      SELECT content_type, data_base64
      FROM uploaded_images
      WHERE id = ${id}
      LIMIT 1
    `;

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Imagen no encontrada.' }, { status: 404 });
    }

    const row = result.rows[0];
    const rawType = String(row.content_type || 'image/webp').toLowerCase();
    const safeContentType = ALLOWED_IMAGE_TYPES.has(rawType) ? rawType : 'image/webp';
    const imageBuffer = Buffer.from(String(row.data_base64), 'base64');

    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        'Content-Type': safeContentType,
        'Content-Length': String(imageBuffer.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Error al leer imagen desde base de datos:', error);
    return NextResponse.json({ error: 'No se pudo cargar la imagen.' }, { status: 500 });
  }
}
