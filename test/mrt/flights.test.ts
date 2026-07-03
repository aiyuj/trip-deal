import { describe, it, expect, vi } from 'vitest';
import * as client from '@/lib/mrt/client';
import { getBulkLowest, getFlightLandingUrl } from '@/lib/mrt/flights';

describe('flights', () => {
  it('maps bulk-lowest raw fields to FlightDeal', async () => {
    vi.spyOn(client, 'mrtPost').mockResolvedValue([
      { fromCity: 'ICN', toCity: 'NRT', departureDate: '2026-08-28', returnDate: '2026-09-01',
        totalPrice: 266500, averagePrice: null, airline: 'LJ', transfer: null, period: 5 },
    ] as never);
    const deals = await getBulkLowest('ICN', 5);
    expect(deals[0]).toMatchObject({ from: 'ICN', to: 'NRT', price: 266500, airline: 'LJ' });
  });

  it('returns landing url string', async () => {
    vi.spyOn(client, 'mrtPost').mockResolvedValue('https://flights.myrealtrip.com/x' as never);
    const url = await getFlightLandingUrl({ depAirportCd: 'ICN', arrAirportCd: 'BKK', tripTypeCd: 'RT' });
    expect(url).toContain('flights.myrealtrip.com');
  });
});
