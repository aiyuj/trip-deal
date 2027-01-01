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
