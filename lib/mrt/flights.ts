import { mrtPost } from './client';
import type { FlightDeal } from './types';

export const ORIGIN = 'ICN';

interface RawDeal {
  fromCity: string; toCity: string; departureDate: string; returnDate: string | null;
  totalPrice: number; averagePrice: number | null; airline: string | null;
  transfer: number | null; period: number | null;
}

const toDeal = (r: RawDeal): FlightDeal => ({
  from: r.fromCity, to: r.toCity, departureDate: r.departureDate, returnDate: r.returnDate,
  price: r.totalPrice, averagePrice: r.averagePrice, airline: r.airline,
  transfer: r.transfer, period: r.period,
});

export async function getBulkLowest(depCityCd: string, period: number): Promise<FlightDeal[]> {
  const data = await mrtPost<RawDeal[]>('/v1/products/flight/calendar/bulk-lowest', { depCityCd, period }, 21600);
  return data.map(toDeal);
}

export async function getCalendarWindow(depCityCd: string, arrCityCd: string, period: number): Promise<FlightDeal[]> {
  const data = await mrtPost<RawDeal[]>('/v1/products/flight/calendar/window', { depCityCd, arrCityCd, period }, 43200);
  return data.map(toDeal);
}

export async function getFlightLandingUrl(p: {
  depAirportCd: string; arrAirportCd: string; tripTypeCd: 'RT' | 'OW';
  depDate?: string; arrDate?: string; adult?: number;
}): Promise<string> {
  return mrtPost<string>('/v1/products/flight/fare-query-landing-url', { adult: 1, ...p }, 3600);
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// 주의: 실측 결과(2026-07-08) MRT의 이 엔드포인트는 startDate/endDate를 무시하고
// 항상 "오늘부터 6일"만 반환한다. 문서상 params가 잘못된 게 아니라 실제 API 동작이
// 그렇다 — 그래서 요청한 date와 무관하게 응답이 그 6일 범위 밖이면 아래 필터에서
// 항상 null이 나온다. UI(FilterBar.tsx)는 이 실측 범위로 날짜 선택을 제한해뒀지만,
// 이 함수 자체는 그 제약을 모르고 임의의 date를 그대로 받는다 — 나중에 UI 제약을
// 넓히기 전에 이 실측이 여전히 유효한지 재확인할 것.
export async function getPriceForDate(
  depCityCd: string, arrCityCd: string, date: string, period: number,
): Promise<FlightDeal | null> {
  const data = await mrtPost<RawDeal[]>('/v1/products/flight/calendar', {
    depCityCd, arrCityCd, period, startDate: date, endDate: addDays(date, 1),
  }, 3600);
  const match = data.find(d => d.departureDate === date);
  return match ? toDeal(match) : null;
}
