import type { FlightDeal, EnrichedDeal } from '@/lib/mrt/types';
import { destinations } from '@/data/destinations';
import { seasons } from '@/data/seasons';
import { getAirportDirectory } from '@/lib/mrt/airports';
import { getPriceForDate, ORIGIN } from '@/lib/mrt/flights';
import { getWeather } from '@/lib/weather';

export function filterAndSortDeals(deals: FlightDeal[], maxPrice?: number): FlightDeal[] {
  return deals
    .filter(d => (maxPrice ? d.price <= maxPrice : true))
    .sort((a, b) => a.price - b.price);
}

export async function enrichDeal(deal: FlightDeal): Promise<EnrichedDeal> {
  const dest = destinations[deal.to];
  const resolved = await resolveDestinationName(deal.to);
  let weather: EnrichedDeal['weather'] = null;
  if (dest?.lat !== undefined && dest?.lon !== undefined) {
    try {
      weather = await getWeather(dest.lat, dest.lon, deal.departureDate);
    } catch {
      weather = null;
    }
  }
  return {
    ...deal,
    destinationName: resolved.koName,
    countryName: resolved.countryName,
    emoji: dest?.emoji ?? null,
    seasonTags: seasons[deal.to] ?? [],
    weather,
  };
}

export async function resolveDestinationName(code: string): Promise<{ koName: string; countryName: string | null }> {
  const dest = destinations[code];
  if (dest) return { koName: dest.koName, countryName: dest.countryName };
  try {
    const dir = await getAirportDirectory();
    const entry = dir[code];
    if (entry) return entry;
  } catch {
    // 조회 실패 시 IATA 코드로 폴백
  }
  return { koName: code, countryName: null };
}

export async function getDealsForDate(date: string, period: number): Promise<FlightDeal[]> {
  const codes = Object.keys(destinations);
  const results = await Promise.allSettled(
    codes.map(code => getPriceForDate(ORIGIN, code, date, period)),
  );
  const deals: FlightDeal[] = [];
  for (const r of results) {
    if (r.status === 'fulfilled' && r.value !== null) deals.push(r.value);
  }
  return deals;
}
