import type { FlightDeal, EnrichedDeal } from '@/lib/mrt/types';
import { destinations } from '@/data/destinations';
import { seasons } from '@/data/seasons';
import { getAirportDirectory } from '@/lib/mrt/airports';
import { getPriceForDate, ORIGIN } from '@/lib/mrt/flights';
import { getWeather } from '@/lib/weather';
import { cityKoName } from '@/lib/names';

// MRT는 같은 도시를 "시티코드"와 "특정 공항코드" 둘로 따로 반환하는데, 이 둘이 MRT 자체
// 사전에서 서로 다른 한글 이름을 받는 경우(예: TYO="동경" vs NRT="도쿄") destinationName
// 기준 중복제거(dedupeByDestinationName)로도 안 걸러진다. 우리가 이미 실제 공항코드로
// 큐레이션해둔 도시들의 시티코드는 여기서 직접 제외한다. (실측 확인된 것만, 전수조사 아님 —
// 새 중복 사례를 발견하면 여기 추가할 것)
const KNOWN_DUPLICATE_CITY_CODES = new Set(['TYO' /* 도쿄, NRT로 커버 */, 'OSA' /* 오사카, KIX로 커버 */]);

export function filterAndSortDeals(deals: FlightDeal[], maxPrice?: number): FlightDeal[] {
  return deals
    .filter(d => !KNOWN_DUPLICATE_CITY_CODES.has(d.to))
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
  // 공항 사전은 지방 공항이 빠져 있고 도시명 대신 공항명("나리타", "치토세")을 주므로 고정 도시명이 우선
  const fixed = cityKoName(code);
  try {
    const entry = (await getAirportDirectory())[code];
    if (fixed) return { koName: fixed, countryName: entry?.countryName ?? null };
    if (entry) return entry;
  } catch {
    // 조회 실패 시 고정 도시명 → IATA 코드로 폴백
  }
  return { koName: fixed ?? code, countryName: null };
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
