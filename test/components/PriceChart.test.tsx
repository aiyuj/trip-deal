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
