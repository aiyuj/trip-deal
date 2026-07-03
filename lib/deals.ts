import type { FlightDeal, EnrichedDeal } from '@/lib/mrt/types';
import { destinations } from '@/data/destinations';
import { seasons } from '@/data/seasons';

export function filterAndSortDeals(deals: FlightDeal[], maxPrice?: number): FlightDeal[] {
  return deals
    .filter(d => (maxPrice ? d.price <= maxPrice : true))
    .sort((a, b) => a.price - b.price);
}

export function enrichDeal(deal: FlightDeal): EnrichedDeal {
  const dest = destinations[deal.to];
  return {
    ...deal,
    destinationName: dest?.koName ?? deal.to,
    countryName: dest?.countryName ?? null,
    emoji: dest?.emoji ?? null,
    seasonTags: seasons[deal.to] ?? [],
  };
}
