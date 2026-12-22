import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { translateTextEsToEn } from '@/app/lib/translate';

export async function POST(request: Request) {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;

  if (!session?.user || (role !== 'host' && role !== 'admin')) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      title?: string;
      description?: string;
    };

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description =
      typeof body.description === 'string' ? body.description.trim() : '';

    if (!title && !description) {
      return NextResponse.json(
        { error: 'Envía al menos un título o una descripción para traducir.' },
        { status: 400 }
      );
    }

    const [titleEn, descriptionEn] = await Promise.all([
      title ? translateTextEsToEn(title) : Promise.resolve(null),
      description ? translateTextEsToEn(description) : Promise.resolve(null),
    ]);

    return NextResponse.json({
      titleEn: titleEn || '',
      descriptionEn: descriptionEn || '',
    });
  } catch (error) {
    console.error('[API /translate] Error:', error);
    return NextResponse.json(
      { error: 'No se pudo completar la traducción automática.' },
      { status: 500 }
    );
  }
}
