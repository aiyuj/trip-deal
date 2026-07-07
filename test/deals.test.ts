import { describe, it, expect, vi, afterEach } from 'vitest';
import { filterAndSortDeals, enrichDeal, resolveDestinationName } from '@/lib/deals';
import type { FlightDeal } from '@/lib/mrt/types';
import * as airports from '@/lib/mrt/airports';

afterEach(() => vi.restoreAllMocks());

const mk = (to: string, price: number): FlightDeal => ({
  from: 'ICN', to, departureDate: '2026-09-01', returnDate: '2026-09-05',
  price, averagePrice: null, airline: '7C', transfer: 0, period: 5,
});

describe('filterAndSortDeals', () => {
  it('sorts ascending by price', () => {
    const out = filterAndSortDeals([mk('BKK', 320000), mk('NRT', 260000)]);
    expect(out.map(d => d.to)).toEqual(['NRT', 'BKK']);
  });
  it('filters by maxPrice', () => {
    const out = filterAndSortDeals([mk('BKK', 320000), mk('NRT', 260000)], 300000);
    expect(out.map(d => d.to)).toEqual(['NRT']);
  });
});

describe('enrichDeal', () => {
  it('joins destination name and season tags', async () => {
    const e = await enrichDeal(mk('NRT', 260000));
    expect(e.destinationName).toBe('도쿄');
    expect(e.seasonTags.length).toBeGreaterThan(0);
  });
  it('falls back to the airport directory, then IATA code, when unknown', async () => {
    vi.spyOn(airports, 'getAirportDirectory').mockResolvedValue({});
    const e = await enrichDeal(mk('ZZZ', 100000));
    expect(e.destinationName).toBe('ZZZ');
    expect(e.seasonTags).toEqual([]);
  });
});

describe('resolveDestinationName', () => {
  it('uses the static destinations entry when present', async () => {
    const r = await resolveDestinationName('NRT');
    expect(r).toEqual({ koName: '도쿄', countryName: '일본' });
  });

  it('falls back to the airport directory when not in static destinations', async () => {
    vi.spyOn(airports, 'getAirportDirectory').mockResolvedValue({
      HIJ: { koName: '히로시마', countryName: '일본' },
    });
    const r = await resolveDestinationName('HIJ');
    expect(r).toEqual({ koName: '히로시마', countryName: '일본' });
  });

  it('falls back to the IATA code when neither source has it', async () => {
    vi.spyOn(airports, 'getAirportDirectory').mockResolvedValue({});
    const r = await resolveDestinationName('ZZZ');
    expect(r).toEqual({ koName: 'ZZZ', countryName: null });
  });

  it('falls back to the IATA code when the airport directory call throws', async () => {
    vi.spyOn(airports, 'getAirportDirectory').mockRejectedValue(new Error('boom'));
    const r = await resolveDestinationName('ZZZ');
    expect(r).toEqual({ koName: 'ZZZ', countryName: null });
  });
});
