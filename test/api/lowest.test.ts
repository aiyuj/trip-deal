import { describe, it, expect, vi } from 'vitest';
import * as flights from '@/lib/mrt/flights';
import { GET } from '@/app/api/flights/lowest/route';

const req = (qs: string) => new Request(`http://x/api/flights/lowest?${qs}`);

describe('GET /api/flights/lowest', () => {
  it('returns sorted enriched deals', async () => {
    vi.spyOn(flights, 'getBulkLowest').mockResolvedValue([
      { from: 'ICN', to: 'BKK', departureDate: '2026-09-06', returnDate: '2026-09-10', price: 326300, averagePrice: null, airline: '7C', transfer: null, period: 5 },
      { from: 'ICN', to: 'NRT', departureDate: '2026-08-28', returnDate: '2026-09-01', price: 266500, averagePrice: null, airline: 'LJ', transfer: null, period: 5 },
    ]);
    const res = await GET(req('period=5'));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.deals[0].to).toBe('NRT');
    expect(body.deals[0].destinationName).toBe('도쿄');
  });

  it('rejects out-of-range period', async () => {
    const res = await GET(req('period=9'));
    expect(res.status).toBe(400);
  });

  it('maps MRT failure to 502', async () => {
    vi.spyOn(flights, 'getBulkLowest').mockRejectedValue(new Error('boom'));
    const res = await GET(req('period=5'));
    expect(res.status).toBe(502);
  });
});
