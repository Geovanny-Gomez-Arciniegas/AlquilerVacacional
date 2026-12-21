import { NextResponse } from 'next/server';
import { getIndexNowKey } from '@/app/lib/indexnow';

export function GET() {
  const key = getIndexNowKey();
  return new NextResponse(key, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
