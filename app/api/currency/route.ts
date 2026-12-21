import { NextResponse } from 'next/server';
import { fetchLiveExchangeRates } from '@/app/lib/currency';

export async function GET() {
  const payload = await fetchLiveExchangeRates();
  return NextResponse.json(payload, {
    status: 200,
    headers: {
      'Cache-Control': 'public, s-maxage=21600, stale-while-revalidate=43200',
    },
  });
}
