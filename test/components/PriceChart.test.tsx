import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { PriceChart } from '@/components/PriceChart';
import type { FlightDeal } from '@/lib/mrt/types';

const deals: FlightDeal[] = [
  { from: 'ICN', to: 'BKK', departureDate: '2026-09-06', returnDate: null, price: 320000, averagePrice: null, airline: null, transfer: null, period: 5 },
  { from: 'ICN', to: 'BKK', departureDate: '2026-09-07', returnDate: null, price: 280000, averagePrice: null, airline: null, transfer: null, period: 5 },
];

describe('PriceChart', () => {
  it('renders one bar per deal', () => {
    const { container } = render(<PriceChart deals={deals} />);
    expect(container.querySelectorAll('rect').length).toBe(2);
  });
  it('renders nothing for empty data', () => {
    const { container } = render(<PriceChart deals={[]} />);
    expect(container.querySelector('svg')).toBeNull();
  });
});

describe('PriceChart readability', () => {
  const many: FlightDeal[] = Array.from({ length: 180 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    return { from: 'ICN', to: 'BKK', departureDate: d, returnDate: null, price: 300000 + (i % 7) * 10000, averagePrice: null, airline: null, transfer: null, period: 5 };
  });
  it('groups 180 days into weekly bars so each bar stays readable', () => {
    const { container } = render(<PriceChart deals={many} />);
    const n = container.querySelectorAll('rect').length;
    expect(n).toBeGreaterThanOrEqual(25);
    expect(n).toBeLessThanOrEqual(27);
  });
  it('draws price ticks and date labels', () => {
    const { container } = render(<PriceChart deals={deals} />);
    const texts = Array.from(container.querySelectorAll('text')).map(t => t.textContent);
    expect(texts.some(t => /만$/.test(t ?? ''))).toBe(true);
    expect(texts).toContain('9/6');
    expect(container.querySelectorAll('line').length).toBe(3);
  });
  it('uses high-contrast fills', () => {
    const { container } = render(<PriceChart deals={deals} />);
    const classes = Array.from(container.querySelectorAll('rect')).map(r => r.getAttribute('class') ?? '');
    expect(classes.some(c => c.includes('fill-emerald-600'))).toBe(true);
    expect(classes.some(c => c.includes('fill-sky-600'))).toBe(true);
    expect(classes.some(c => c.includes('slate-300'))).toBe(false);
  });
});
