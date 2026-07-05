import { describe, it, expect, vi } from 'vitest';
import * as flights from '@/lib/mrt/flights';
import { GET } from '@/app/api/flights/window/route';

describe('GET /api/flights/window', () => {
  it('returns deals for a route', async () => {
    vi.spyOn(flights, 'getCalendarWindow').mockResolvedValue([
      { from: 'ICN', to: 'BKK', departureDate: '2026-09-06', returnDate: '2026-09-10', price: 326300, averagePrice: null, airline: '7C', transfer: 0, period: 5 },
    ]);
    const res = await GET(new Request('http://x/api/flights/window?to=BKK&period=5'));
    expect(res.status).toBe(200);
    expect((await res.json()).deals[0].to).toBe('BKK');
  });
  it('400 when to missing', async () => {
    const res = await GET(new Request('http://x/api/flights/window?period=5'));
    expect(res.status).toBe(400);
  });
});
