import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DestinationCard } from '@/components/DestinationCard';
import type { EnrichedDeal } from '@/lib/mrt/types';

const deal: EnrichedDeal = {
  from: 'ICN', to: 'NRT', departureDate: '2026-08-28', returnDate: '2026-09-01',
  price: 266500, averagePrice: null, airline: 'LJ', transfer: 0, period: 5,
  destinationName: '도쿄', countryName: '일본', emoji: '🗼', seasonTags: [{ label: '봄·가을 추천', kind: 'good' }],
  weather: null,
};

describe('DestinationCard', () => {
  it('shows destination, price and dates', () => {
    render(<DestinationCard deal={deal} />);
    expect(screen.getByText('도쿄')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveTextContent('266,500원');
    expect(screen.getByText("8/28(금) – 9/1(화)")).toBeInTheDocument();
  });
  it('links to detail page', () => {
    render(<DestinationCard deal={deal} />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/d/NRT');
  });

  it('carries the list it came from so the detail page can link back to it', () => {
    render(<DestinationCard deal={deal} from="japan" />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/d/NRT?from=japan');
  });

  it('shows a compact weather badge when weather is present', () => {
    render(<DestinationCard deal={{ ...deal, weather: { tempC: 28, isEstimate: false } }} />);
    expect(screen.getByText(/28°C/)).toBeInTheDocument();
  });

  it('marks estimated weather distinctly from real forecasts', () => {
    render(<DestinationCard deal={{ ...deal, weather: { tempC: 30, isEstimate: true } }} />);
    expect(screen.getByText(/30°C/)).toBeInTheDocument();
    expect(screen.getByText(/평균/)).toBeInTheDocument();
  });

  it('renders no weather badge when weather is null', () => {
    render(<DestinationCard deal={deal} />);
    expect(screen.queryByText(/°C/)).not.toBeInTheDocument();
  });

  it('shows the Korean airline name instead of the code', () => {
    render(<DestinationCard deal={deal} />);
    expect(screen.getByText(/진에어/)).toBeInTheDocument();
    expect(screen.queryByText(/· LJ/)).not.toBeInTheDocument();
  });

  it('badges the cheapest deal in the list', () => {
    render(<DestinationCard deal={deal} cheapestPrice={266500} />);
    expect(screen.getByText('최저')).toBeInTheDocument();
  });

  it('shows how much pricier a deal is than the cheapest', () => {
    render(<DestinationCard deal={deal} cheapestPrice={213000} />);
    expect(screen.queryByText('최저')).not.toBeInTheDocument();
    expect(screen.getByText('최저보다 +5.4만')).toBeInTheDocument();
  });

  it('does not decorate with emoji', () => {
    const { container } = render(<DestinationCard deal={deal} />);
    expect(container.textContent).not.toMatch(/🗼|✈️/);
  });
});
