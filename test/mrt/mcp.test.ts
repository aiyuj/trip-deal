import { describe, it, expect } from 'vitest';
import { parseFareCalendar, mergeMcpSnapshot, landingUrl, pickNewerSnapshot } from '@/lib/mrt/mcp';
import { snapshotKey, type Snapshot } from '@/lib/mrt/client';

// 공개 MCP flightsFareCalendar 응답(content[0].text 를 JSON.parse 한 것) 실측 모양
const mcpResult = {
  success: true,
  meta: { status: 200 },
  result: {
    summary: { total: 3, returned: 3, cheapestPrice: 311300 },
    cheapest: { departureDate: '2027-02-02', returnDate: '2027-02-06', airline: 'ZE', totalPrice: 311300, cardCode: 'IBK', departureAirport: 'ICN', arrivalAirport: 'NRT' },
    items: [
      { departureDate: '2027-02-02', returnDate: '2027-02-06', airline: 'ZE', totalPrice: 311300, cardCode: 'IBK', departureAirport: 'ICN', arrivalAirport: 'NRT' },
      { departureDate: '2027-01-02', returnDate: '2027-01-06', airline: 'RS', totalPrice: 316800, cardCode: null, departureAirport: 'ICN', arrivalAirport: 'NRT' },
      { departureDate: '2027-01-03', returnDate: '2027-01-07', airline: 'RS', totalPrice: 0, cardCode: null, departureAirport: 'ICN', arrivalAirport: 'NRT' },
      { departureDate: '2027-01-04', returnDate: null, airline: null, totalPrice: null, cardCode: null },
    ],
  },
};

describe('parseFareCalendar', () => {
  it('turns MCP items into partner-API shaped rows sorted by departure date, dropping rows without a price', () => {
    expect(parseFareCalendar(mcpResult, { to: 'NRT', period: 5 })).toEqual([
      { fromCity: 'ICN', toCity: 'NRT', period: 5, departureDate: '2027-01-02', returnDate: '2027-01-06', totalPrice: 316800, airline: 'RS', transfer: null, averagePrice: null },
      { fromCity: 'ICN', toCity: 'NRT', period: 5, departureDate: '2027-02-02', returnDate: '2027-02-06', totalPrice: 311300, airline: 'ZE', transfer: null, averagePrice: null },
    ]);
  });

  it('keeps the cheaper row when a departure date appears twice', () => {
    const dup = { success: true, result: { items: [
      { departureDate: '2027-01-02', returnDate: '2027-01-06', airline: 'A', totalPrice: 300000 },
      { departureDate: '2027-01-02', returnDate: '2027-01-06', airline: 'B', totalPrice: 290000 },
    ] } };
    const rows = parseFareCalendar(dup, { to: 'NRT', period: 5 });
    expect(rows).toHaveLength(1);
    expect(rows[0].airline).toBe('B');
  });

  it('returns [] when there are no flights and throws on an error response', () => {
    expect(parseFareCalendar({ success: true, result: { items: [] } }, { to: 'KIJ', period: 3 })).toEqual([]);
    expect(() => parseFareCalendar({ success: false, error: 'bad' }, { to: 'NRT', period: 3 })).toThrow();
    expect(() => parseFareCalendar(null, { to: 'NRT', period: 3 })).toThrow();
  });
});

const row = (to: string, period: number, dep: string, price: number) => ({
  fromCity: 'ICN', toCity: to, period, departureDate: dep,
  returnDate: dep.replace(/\d\d$/, d => String(Number(d) + period - 1).padStart(2, '0')),
  totalPrice: price, airline: 'XX', transfer: null, averagePrice: null,
});
const bulkKey = (p: number) => snapshotKey('/v1/products/flight/calendar/bulk-lowest', { depCityCd: 'ICN', period: p });
const windowKey = (to: string) => snapshotKey('/v1/products/flight/calendar/window', { depCityCd: 'ICN', arrCityCd: to, period: 5 });
const calKey = (to: string, p: number) => snapshotKey('/v1/products/flight/calendar', { depCityCd: 'ICN', arrCityCd: to, period: p });
const airportsKey = snapshotKey('/v1/products/flight/airports', { sort: 'airportKoName', order: 'asc', size: 10000, page: 0 });

describe('mergeMcpSnapshot', () => {
  const prev: Snapshot = {
    generatedAt: '2026-12-30T13:38:04.819Z',
    entries: {
      [bulkKey(5)]: [
        { ...row('NRT', 5, '2027-01-02', 352500), averagePrice: 400000 },
        row('BCN', 5, '2027-03-01', 900000),
        row('ALA', 5, '2026-12-20', 500000), // 지난 출발일 — 지워져야 함
      ],
      [windowKey('NRT')]: [row('NRT', 5, '2026-12-20', 1), row('NRT', 5, '2027-01-02', 352500)],
      [windowKey('KIX')]: [row('KIX', 5, '2026-12-20', 1), row('KIX', 5, '2027-01-10', 257100)],
      [airportsKey]: { airports: [{ airport: { code: 'NRT' } }] },
      [snapshotKey('/v1/mylink', { targetUrl: landingUrl('NRT', '2027-02-02', '2027-02-06') })]: { mylink: 'https://myrealt.rip/keep', mylinkId: 1 },
      [snapshotKey('/v1/mylink', { targetUrl: landingUrl('NRT', '2026-12-20', '2026-12-24') })]: { mylink: 'https://myrealt.rip/old', mylinkId: 2 },
    },
  };
  const fresh = {
    NRT: { 5: [row('NRT', 5, '2027-01-02', 316800), row('NRT', 5, '2027-01-03', 330000), row('NRT', 5, '2027-02-02', 311300)], 3: [row('NRT', 3, '2027-01-05', 250000)] },
    KIX: { 5: [] },
  };
  const out = mergeMcpSnapshot(prev, fresh, { today: '2027-01-01', generatedAt: '2027-01-01T06:00:00.000Z', calendarCodes: ['NRT'] });

  it('stamps the new check time and source', () => {
    expect(out.generatedAt).toBe('2027-01-01T06:00:00.000Z');
    expect(out.source).toBe('mcp');
  });

  it('replaces the refreshed route in bulk-lowest with its cheapest fare, keeping the old averagePrice', () => {
    const p5 = out.entries[bulkKey(5)] as ReturnType<typeof row>[];
    const nrt = p5.find(d => d.toCity === 'NRT')!;
    expect(nrt.totalPrice).toBe(311300);
    expect(nrt.departureDate).toBe('2027-02-02');
    expect(nrt.averagePrice).toBe(400000);
    expect(p5.find(d => d.toCity === 'BCN')?.totalPrice).toBe(900000); // 새로 못 받은 노선은 유지
    expect(p5.find(d => d.toCity === 'ALA')).toBeUndefined(); // 지난 날짜는 제거
  });

  it('adds a period that had no bulk-lowest entry yet', () => {
    const p3 = out.entries[bulkKey(3)] as ReturnType<typeof row>[];
    expect(p3.map(d => d.toCity)).toEqual(['NRT']);
  });

  it('writes the 180-day window for period 5, and keeps the old window minus past dates when MCP returned nothing', () => {
    expect((out.entries[windowKey('NRT')] as unknown[]).length).toBe(3);
    expect(out.entries[windowKey('KIX')]).toEqual([row('KIX', 5, '2027-01-10', 257100)]);
  });

  it('writes the date-search calendar (today..+6 days) only for the curated codes', () => {
    expect((out.entries[calKey('NRT', 5)] as { departureDate: string }[]).map(d => d.departureDate)).toEqual(['2027-01-02', '2027-01-03']);
    expect(out.entries[calKey('NRT', 3)]).toEqual([row('NRT', 3, '2027-01-05', 250000)]);
    expect(out.entries[calKey('KIX', 5)]).toBeUndefined();
  });

  it('adds the landing URL for the cheapest window date so the detail page can link to it', () => {
    const k = snapshotKey('/v1/products/flight/fare-query-landing-url', { adult: 1, depAirportCd: 'ICN', arrAirportCd: 'NRT', tripTypeCd: 'RT', depDate: '2027-02-02', arrDate: '2027-02-06' });
    expect(out.entries[k]).toBe('https://air-web.myrealtrip.com/results?trip=A.ICN.A.NRT.2027-02-02%2FA.NRT.A.ICN.2027-02-06&adult=1&tripType=ROUND_TRIP');
  });

  it('keeps the airport directory and still-valid affiliate links, drops links for past dates', () => {
    expect(out.entries[airportsKey]).toEqual({ airports: [{ airport: { code: 'NRT' } }] });
    const links = Object.values(out.entries).filter((v): v is { mylink: string } => !!v && typeof v === 'object' && 'mylink' in v).map(v => v.mylink);
    expect(links).toEqual(['https://myrealt.rip/keep']);
  });

  it('does not mutate the previous snapshot', () => {
    expect((prev.entries[bulkKey(5)] as unknown[]).length).toBe(3);
  });
});

describe('pickNewerSnapshot', () => {
  const bundled = { generatedAt: '2026-12-30T00:00:00Z', entries: { a: 1 } };
  it('uses the live copy only when it is a valid, newer snapshot', () => {
    expect(pickNewerSnapshot(bundled, { generatedAt: '2027-01-01T00:00:00Z', entries: { b: 2 } })?.entries).toEqual({ b: 2 });
    expect(pickNewerSnapshot(bundled, { generatedAt: '2026-12-01T00:00:00Z', entries: { b: 2 } })).toBeNull();
    expect(pickNewerSnapshot(bundled, { generatedAt: '2027-01-01T00:00:00Z' })).toBeNull();
    expect(pickNewerSnapshot(bundled, 'nope')).toBeNull();
  });
});
