import { describe, it, expect, vi, afterEach } from 'vitest';
import { filterAndSortDeals, enrichDeal, resolveDestinationName, getDealsForDate, dedupeByDestinationName } from '@/lib/deals';
import type { FlightDeal, EnrichedDeal } from '@/lib/mrt/types';
import * as airports from '@/lib/mrt/airports';
import * as flights from '@/lib/mrt/flights';
import * as weather from '@/lib/weather';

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
  it('excludes known duplicate city codes even when cheaper than the airport code they duplicate', () => {
    // TYO(도쿄 시티코드)와 OSA(오사카 시티코드)는 각각 NRT/KIX와 같은 도시라 제외돼야 함
    const out = filterAndSortDeals([mk('TYO', 100000), mk('NRT', 260000), mk('OSA', 50000), mk('KIX', 170000)]);
    expect(out.map(d => d.to)).toEqual(['KIX', 'NRT']);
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

  it('attaches weather when the destination has coordinates', async () => {
    vi.spyOn(weather, 'getWeather').mockResolvedValue({ tempC: 28, isEstimate: false });
    const e = await enrichDeal(mk('BKK', 300000));
    expect(e.weather).toEqual({ tempC: 28, isEstimate: false });
  });

  it('leaves weather null when the destination has no coordinates or the lookup fails', async () => {
    vi.spyOn(weather, 'getWeather').mockRejectedValue(new Error('boom'));
    const e = await enrichDeal(mk('BKK', 300000));
    expect(e.weather).toBeNull();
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

describe('getDealsForDate', () => {
  it('collects deals across all registered destinations for the given date', async () => {
    vi.spyOn(flights, 'getPriceForDate').mockImplementation(async (_dep, arr, date) => (
      arr === 'NRT' ? { from: 'ICN', to: 'NRT', departureDate: date, returnDate: null, price: 200000, averagePrice: null, airline: null, transfer: null, period: 5 } : null
    ));
    const deals = await getDealsForDate('2026-08-15', 5);
    expect(deals).toHaveLength(1);
    expect(deals[0]).toMatchObject({ to: 'NRT', departureDate: '2026-08-15' });
  });

  it('omits destinations whose lookup rejects instead of throwing', async () => {
    vi.spyOn(flights, 'getPriceForDate').mockImplementation(async (_dep, arr) => {
      if (arr === 'NRT') throw new Error('boom');
      return null;
    });
    const deals = await getDealsForDate('2026-08-15', 5);
    expect(deals).toEqual([]);
  });

  it('keeps a succeeding destination even when a different destination rejects', async () => {
    vi.spyOn(flights, 'getPriceForDate').mockImplementation(async (_dep, arr, date) => {
      if (arr === 'NRT') throw new Error('boom');
      if (arr === 'BKK') {
        return { from: 'ICN', to: 'BKK', departureDate: date, returnDate: null, price: 300000, averagePrice: null, airline: null, transfer: null, period: 5 };
      }
      return null;
    });
    const deals = await getDealsForDate('2026-08-15', 5);
    expect(deals).toHaveLength(1);
    expect(deals[0]).toMatchObject({ to: 'BKK', departureDate: '2026-08-15' });
  });
});

const mkEnriched = (to: string, price: number, destinationName: string, countryName: string | null): EnrichedDeal => ({
  from: 'ICN', to, departureDate: '2026-09-01', returnDate: '2026-09-05',
  price, averagePrice: null, airline: '7C', transfer: 0, period: 5,
  destinationName, countryName, emoji: null, seasonTags: [], weather: null,
});

describe('dedupeByDestinationName', () => {
  it('keeps only the cheapest entry when multiple codes resolve to the same city', () => {
    // MRT는 같은 도시를 시티코드/공항코드로 따로 반환한다 (예: 오사카 = KIX vs OSA, 도쿄 = NRT vs TYO)
    const deals = [
      mkEnriched('KIX', 170000, '오사카', '일본'),
      mkEnriched('OSA', 210000, '오사카', '일본'),
      mkEnriched('NRT', 240000, '도쿄', '일본'),
    ];
    const out = dedupeByDestinationName(deals);
    expect(out).toHaveLength(2);
    expect(out.find(d => d.destinationName === '오사카')).toMatchObject({ to: 'KIX', price: 170000 });
  });

  it('does not merge same-name destinations in different countries', () => {
    const deals = [
      mkEnriched('AAA', 100000, '동일이름', '나라1'),
      mkEnriched('BBB', 200000, '동일이름', '나라2'),
    ];
    const out = dedupeByDestinationName(deals);
    expect(out).toHaveLength(2);
  });

  it('preserves input order among surviving entries', () => {
    const deals = [
      mkEnriched('BKK', 300000, '방콕', '태국'),
      mkEnriched('KIX', 170000, '오사카', '일본'),
      mkEnriched('OSA', 210000, '오사카', '일본'),
    ];
    const out = dedupeByDestinationName(deals);
    expect(out.map(d => d.to)).toEqual(['BKK', 'KIX']);
  });
});
