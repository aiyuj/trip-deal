import { describe, it, expect } from 'vitest';
import { formatKRW, formatDateRange } from '@/lib/format';

describe('format', () => {
  it('formats won to 만원 (floor)', () => { expect(formatKRW(266500)).toBe('26만원'); });
  it('formats date range', () => { expect(formatDateRange('2026-08-28', '2026-09-01')).toBe('8/28~9/1'); });
  it('handles null return date', () => { expect(formatDateRange('2026-08-28', null)).toBe('8/28'); });
});
