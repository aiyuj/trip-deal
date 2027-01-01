import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { cityKoName, airlineKoName } from '@/lib/names';
import { isJapanCode } from '@/lib/japan';

const snapshot = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'mrt-snapshot.json'), 'utf8'));
const rows: { toCity?: string; airline?: string | null }[] = Object.values(snapshot.entries as Record<string, unknown>)
  .filter(Array.isArray).flat() as { toCity?: string; airline?: string | null }[];
const destCodes = [...new Set(rows.map(r => r.toCity).filter((c): c is string => !!c))];
const airlineCodes = [...new Set(rows.map(r => r.airline).filter((c): c is string => !!c))];
const hangul = /^[가-힣·\s]+$/;

describe('cityKoName', () => {
  it('names the small Japanese airports that used to show as raw codes', () => {
    expect(cityKoName('YGJ')).toBe('요나고');
    expect(cityKoName('MMY')).toBe('미야코지마');
    expect(cityKoName('OIT')).toBe('오이타');
    expect(cityKoName('KOJ')).toBe('가고시마');
    expect(cityKoName('OKJ')).toBe('오카야마');
    expect(cityKoName('HND')).toBe('도쿄');
  });
  it('has a Korean name for every destination in the current snapshot', () => {
    expect(destCodes.length).toBeGreaterThan(20);
    const missing = destCodes.filter(c => !cityKoName(c) || !hangul.test(cityKoName(c)!));
    expect(missing).toEqual([]);
  });
  it('covers every Japanese airport we list', () => {
    const missing = destCodes.filter(c => isJapanCode(c)).filter(c => !cityKoName(c));
    expect(missing).toEqual([]);
  });
  it('returns null for an unknown code', () => { expect(cityKoName('ZZZ')).toBeNull(); });
});

describe('airlineKoName', () => {
  it('names Korean carriers', () => {
    expect(airlineKoName('LJ')).toBe('진에어');
    expect(airlineKoName('7C')).toBe('제주항공');
    expect(airlineKoName('TW')).toBe('티웨이항공');
    expect(airlineKoName('RS')).toBe('에어서울');
    expect(airlineKoName('ZE')).toBe('이스타항공');
    expect(airlineKoName('KE')).toBe('대한항공');
    expect(airlineKoName('BX')).toBe('에어부산');
  });
  it('has a Korean name for every airline code in the current snapshot', () => {
    expect(airlineCodes.length).toBeGreaterThan(5);
    const missing = airlineCodes.filter(c => !airlineKoName(c) || !/[가-힣]/.test(airlineKoName(c)!));
    expect(missing).toEqual([]);
  });
  it('falls back to the code for an unknown airline and null for none', () => {
    expect(airlineKoName('Q9')).toBe('Q9');
    expect(airlineKoName(null)).toBeNull();
  });
});
