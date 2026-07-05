import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DestinationCard } from '@/components/DestinationCard';
import type { EnrichedDeal } from '@/lib/mrt/types';

const deal: EnrichedDeal = {
  from: 'ICN', to: 'NRT', departureDate: '2026-08-28', returnDate: '2026-09-01',
  price: 266500, averagePrice: null, airline: 'LJ', transfer: 0, period: 5,
  destinationName: '도쿄', countryName: '일본', emoji: '🗼', seasonTags: [{ label: '봄·가을 추천', kind: 'good' }],
};

describe('DestinationCard', () => {
  it('shows destination, price and dates', () => {
    render(<DestinationCard deal={deal} />);
    expect(screen.getByText('도쿄')).toBeInTheDocument();
    expect(screen.getByText(/26만원/)).toBeInTheDocument();
    expect(screen.getByText(/8\/28~9\/1/)).toBeInTheDocument();
  });
  it('links to detail page', () => {
    render(<DestinationCard deal={deal} />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/d/NRT');
  });
});
