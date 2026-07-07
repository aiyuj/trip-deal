import { mrtPost } from './client';

interface RawAirport {
  airport: { code: string; koName?: string; enName?: string };
  country?: { koName?: string };
}
interface AirportsResponse {
  airports: RawAirport[];
  page: number;
  size: number;
}

export async function getAirportDirectory(): Promise<Record<string, { koName: string; countryName: string | null }>> {
  const data = await mrtPost<AirportsResponse>(
    '/v1/products/flight/airports',
    { sort: 'airportKoName', order: 'asc', size: 10000, page: 0 },
    60 * 60 * 24 * 30, // 30일 — 공항 목록은 거의 안 바뀜
  );
  const dir: Record<string, { koName: string; countryName: string | null }> = {};
  for (const a of data.airports) {
    if (!a.airport?.code || !a.airport.koName) continue;
    dir[a.airport.code] = { koName: a.airport.koName, countryName: a.country?.koName ?? null };
  }
  return dir;
}
