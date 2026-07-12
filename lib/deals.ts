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

// MRT는 같은 도시를 여러 코드로 따로 반환한다(시티코드 vs 특정 공항코드 — 예: 오사카는
// KIX(간사이)와 OSA(오사카 시티코드), 도쿄는 NRT(나리타)와 TYO(도쿄 시티코드)). enrichDeal이
// 모든 코드에 실제 지명을 붙여주면서 이 중복이 카드 목록에 그대로 노출된다.
// deals는 이미 가격 오름차순으로 정렬돼 들어온다고 가정 — 같은 이름이 처음 나온 게 최저가이므로
// "처음 본 이름만 유지"만으로 자동으로 최저가가 남는다.
export function dedupeByDestinationName(deals: EnrichedDeal[]): EnrichedDeal[] {
  const seen = new Set<string>();
  const out: EnrichedDeal[] = [];
  for (const d of deals) {
    const key = `${d.destinationName}|${d.countryName ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(d);
  }
  return out;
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
