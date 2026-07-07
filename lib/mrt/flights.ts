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

export async function getPriceForDate(
  depCityCd: string, arrCityCd: string, date: string, period: number,
): Promise<FlightDeal | null> {
  const data = await mrtPost<RawDeal[]>('/v1/products/flight/calendar', {
    depCityCd, arrCityCd, period, startDate: date, endDate: addDays(date, 1),
  }, 3600);
  const match = data.find(d => d.departureDate === date);
  return match ? toDeal(match) : null;
}
