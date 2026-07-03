import { describe, it, expect } from 'vitest';
import { filterAndSortDeals, enrichDeal } from '@/lib/deals';
import type { FlightDeal } from '@/lib/mrt/types';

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
  it('joins destination name and season tags', () => {
    const e = enrichDeal(mk('NRT', 260000));
    expect(e.destinationName).toBe('도쿄');
    expect(e.seasonTags.length).toBeGreaterThan(0);
  });
  it('falls back to IATA when unknown', () => {
    const e = enrichDeal(mk('ZZZ', 100000));
    expect(e.destinationName).toBe('ZZZ');
    expect(e.seasonTags).toEqual([]);
  });
});
