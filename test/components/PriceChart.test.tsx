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
    expect(classes.some(c => c.includes('fill-kin'))).toBe(true); // 최저 막대만 금빛
    expect(classes.some(c => c.includes('fill-ai'))).toBe(true);  // 나머지는 진한 쪽빛
    expect(classes.some(c => c.includes('slate-300'))).toBe(false);
  });
});

describe('PriceChart highlight', () => {
  const tied: FlightDeal[] = [
    { from: 'ICN', to: 'KIX', departureDate: '2027-05-15', returnDate: null, price: 235200, averagePrice: null, airline: null, transfer: null, period: 5 },
    { from: 'ICN', to: 'KIX', departureDate: '2027-05-16', returnDate: null, price: 260000, averagePrice: null, airline: null, transfer: null, period: 5 },
    { from: 'ICN', to: 'KIX', departureDate: '2027-06-28', returnDate: null, price: 235200, averagePrice: null, airline: null, transfer: null, period: 5 },
  ];
  it('highlights the date the page calls cheapest when prices tie', () => {
    const { container } = render(<PriceChart deals={tied} highlightDate="2027-06-28" />);
    const rects = Array.from(container.querySelectorAll('rect'));
    expect(rects[2].getAttribute('class')).toContain('fill-kin');
    expect(rects[0].getAttribute('class')).not.toContain('fill-kin');
    expect(container.textContent).toContain('6/28');
  });
});

describe('PriceChart x labels', () => {
  it('never prints a tick label right next to the last one', () => {
    // 23주 → step 4: 눈금 0,4,…,20 과 마지막 22. 20 과 22 는 붙어 보여서 20 을 뺀다
    const weeks: FlightDeal[] = Array.from({ length: 23 * 7 }, (_, i) => {
      const d = new Date(Date.UTC(2027, 0, 2 + i)).toISOString().slice(0, 10);
      return { from: 'ICN', to: 'YGJ', departureDate: d, returnDate: null, price: 300000, averagePrice: null, airline: null, transfer: null, period: 5 };
    });
    const { container } = render(<PriceChart deals={weeks} />);
    const xs = Array.from(container.querySelectorAll('text')).filter(t => !/만/.test(t.textContent ?? '')).map(t => Number(t.getAttribute('x')));
    const gaps = xs.slice(1).map((x, i) => x - xs[i]);
    expect(Math.min(...gaps)).toBeGreaterThan(30);
  });
});
