import { describe, it, expect, vi } from 'vitest';
import * as client from '@/lib/mrt/client';
import { getBulkLowest, getFlightLandingUrl, getPriceForDate } from '@/lib/mrt/flights';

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

describe('getPriceForDate', () => {
  it('returns the deal matching the requested departure date', async () => {
    vi.spyOn(client, 'mrtPost').mockResolvedValue([
      { fromCity: 'ICN', toCity: 'BKK', departureDate: '2026-08-15', returnDate: '2026-08-19',
        totalPrice: 300000, averagePrice: 350000, airline: '7C', transfer: 0, period: 5 },
      { fromCity: 'ICN', toCity: 'BKK', departureDate: '2026-08-16', returnDate: '2026-08-20',
        totalPrice: 310000, averagePrice: 350000, airline: '7C', transfer: 0, period: 5 },
    ] as never);
    const deal = await getPriceForDate('ICN', 'BKK', '2026-08-15', 5);
    expect(deal).toMatchObject({ to: 'BKK', departureDate: '2026-08-15', price: 300000 });
  });

  it('returns null when no entry matches the requested date', async () => {
    vi.spyOn(client, 'mrtPost').mockResolvedValue([
      { fromCity: 'ICN', toCity: 'BKK', departureDate: '2026-08-16', returnDate: '2026-08-20',
        totalPrice: 310000, averagePrice: null, airline: '7C', transfer: 0, period: 5 },
    ] as never);
    const deal = await getPriceForDate('ICN', 'BKK', '2026-08-15', 5);
    expect(deal).toBeNull();
  });
});
