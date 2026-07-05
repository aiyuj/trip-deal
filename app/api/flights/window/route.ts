import { NextResponse } from 'next/server';
import { getCalendarWindow } from '@/lib/mrt/flights';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const to = searchParams.get('to');
  const period = Number(searchParams.get('period') ?? '5');
  if (!to) return NextResponse.json({ error: 'to is required' }, { status: 400 });
  if (!Number.isInteger(period) || period < 3 || period > 7) {
    return NextResponse.json({ error: 'period must be 3–7' }, { status: 400 });
  }
  try {
    const deals = await getCalendarWindow('ICN', to, period);
    return NextResponse.json({ deals });
  } catch {
    return NextResponse.json({ error: 'upstream unavailable' }, { status: 502 });
  }
}
