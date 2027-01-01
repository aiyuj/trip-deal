import { describe, it, expect } from 'vitest';
import { formatKRW, formatDateRange } from '@/lib/format';

describe('format', () => {
  it('formats won to 만원 (floor)', () => { expect(formatKRW(266500)).toBe('26만원'); });
  it('formats date range', () => { expect(formatDateRange('2026-08-28', '2026-09-01')).toBe('8/28~9/1'); });
  it('handles null return date', () => { expect(formatDateRange('2026-08-28', null)).toBe('8/28'); });
});

import { formatCheckedAt } from '@/lib/format';
describe('formatCheckedAt', () => {
  it('shows the KST check time as "M/D HH:mm 확인"', () => {
    expect(formatCheckedAt('2026-12-31T06:00:00.000Z')).toBe('12/31 15:00 확인');
    expect(formatCheckedAt('2027-01-01T15:05:00.000Z')).toBe('1/2 00:05 확인');
  });
  it('returns null without a time', () => { expect(formatCheckedAt(null)).toBeNull(); });
});

import { formatTripDates, formatPriceGap } from '@/lib/format';
describe('formatTripDates', () => {
  it('adds weekdays to both ends', () => {
    expect(formatTripDates('2027-02-02', '2027-02-06')).toBe('2/2(화) – 2/6(토)');
  });
  it('handles a one-way date', () => { expect(formatTripDates('2027-01-01', null)).toBe('1/1(금)'); });
});
describe('formatPriceGap', () => {
  it('is empty for the cheapest itself', () => { expect(formatPriceGap(213000, 213000)).toBe(''); });
  it('shows the gap to the cheapest in 만원 with one decimal', () => {
    expect(formatPriceGap(245000, 213000)).toBe('최저보다 +3.2만');
    expect(formatPriceGap(313000, 213000)).toBe('최저보다 +10만');
  });
});

import { formatWon } from '@/lib/format';
describe('formatWon', () => {
  it('shows the exact fare with thousands separators', () => {
    expect(formatWon(219400)).toBe('219,400원');
    expect(formatWon(1234500)).toBe('1,234,500원');
  });
});
