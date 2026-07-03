import { NextResponse } from 'next/server';
import { getBulkLowest } from '@/lib/mrt/flights';
import { filterAndSortDeals, enrichDeal } from '@/lib/deals';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const period = Number(searchParams.get('period') ?? '5');
  const maxPriceRaw = searchParams.get('maxPrice');
  const maxPrice = maxPriceRaw ? Number(maxPriceRaw) : undefined;

  if (!Number.isInteger(period) || period < 3 || period > 7) {
    return NextResponse.json({ error: 'period must be an integer 3–7' }, { status: 400 });
  }

  try {
    const raw = await getBulkLowest('ICN', period);
    const deals = filterAndSortDeals(raw, maxPrice).map(enrichDeal);
    return NextResponse.json({ deals, fetchedAt: new Date().toISOString() });
  } catch {
    return NextResponse.json({ error: 'upstream unavailable' }, { status: 502 });
  }
}
