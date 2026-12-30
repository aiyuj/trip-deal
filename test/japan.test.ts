import { describe, it, expect } from 'vitest';
import { selectJapanDeals, isJapanCode, JAPAN_AIRPORT_CODES } from '@/lib/japan';
import { getBulkLowest, ORIGIN } from '@/lib/mrt/flights';
import type { FlightDeal } from '@/lib/mrt/types';

const mk = (to: string, price: number): FlightDeal => ({
  from: 'ICN', to, departureDate: '2027-01-10', returnDate: '2027-01-14',
  price, averagePrice: null, airline: null, transfer: null, period: 5,
});

describe('isJapanCode', () => {
  it('recognizes the main Japanese airports', () => {
    for (const c of ['NRT', 'HND', 'KIX', 'FUK', 'CTS', 'OKA', 'NGO']) expect(isJapanCode(c)).toBe(true);
  });
  it('rejects non-Japanese airports', () => {
    for (const c of ['BKK', 'TPE', 'DAD', 'ICN', 'HKG']) expect(isJapanCode(c)).toBe(false);
  });
  it('accepts an unknown code when the airport directory says it is in Japan', () => {
    expect(isJapanCode('XYZ', { XYZ: { koName: '어딘가', countryName: '일본' } })).toBe(true);
    expect(isJapanCode('XYZ', { XYZ: { koName: '어딘가', countryName: '태국' } })).toBe(false);
  });
});

describe('selectJapanDeals', () => {
  it('keeps only Japanese destinations, cheapest first', () => {
    const out = selectJapanDeals([mk('BKK', 150000), mk('NRT', 340000), mk('FUK', 260000), mk('TPE', 200000), mk('OKA', 250000)]);
    expect(out.map(d => d.to)).toEqual(['OKA', 'FUK', 'NRT']);
  });
  it('drops city-code duplicates (TYO/OSA) of airports we already list', () => {
    const out = selectJapanDeals([mk('TYO', 100000), mk('OSA', 90000), mk('KIX', 270000), mk('NRT', 340000)]);
    expect(out.map(d => d.to)).toEqual(['KIX', 'NRT']);
  });
  it('applies a max price', () => {
    const out = selectJapanDeals([mk('KIX', 270000), mk('NRT', 340000)], { maxPrice: 300000 });
    expect(out.map(d => d.to)).toEqual(['KIX']);
  });
});

describe('Japan deals from the recorded snapshot', () => {
  it('lists the major Japanese cities sorted by round-trip price', async () => {
    const out = selectJapanDeals(await getBulkLowest(ORIGIN, 5));
    const codes = out.map(d => d.to);
    for (const c of ['NRT', 'KIX', 'FUK', 'CTS', 'OKA', 'NGO']) expect(codes).toContain(c);
    expect(codes.every(c => JAPAN_AIRPORT_CODES.has(c))).toBe(true);
    const prices = out.map(d => d.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });
});
