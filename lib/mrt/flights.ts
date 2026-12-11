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

// 2026-07 실측 땐 이 엔드포인트가 startDate/endDate를 무시하고 "오늘부터 6일"을 돌려줬지만,
// 2026-12-11 재확인 결과 요청한 범위만 돌려준다. 스냅샷 모드에선 날짜가 키에서 빠지므로
// (client.ts snapshotKey) 기록 스크립트가 windowDays=6 으로 UI 선택 범위(FilterBar, 오늘~+5일)를
// 한 번에 받아 두고, 런타임은 그 목록에서 date 와 같은 출발일만 고른다.
export async function getPriceForDate(
  depCityCd: string, arrCityCd: string, date: string, period: number, windowDays = 1,
): Promise<FlightDeal | null> {
  const data = await mrtPost<RawDeal[]>('/v1/products/flight/calendar', {
    depCityCd, arrCityCd, period, startDate: date, endDate: addDays(date, windowDays),
  }, 3600);
  const match = data.find(d => d.departureDate === date);
  return match ? toDeal(match) : null;
}
