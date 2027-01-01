// 마이리얼트립 공개 MCP(키·IP 등록 불필요)의 flightsFareCalendar 응답을 파트너 API 스냅샷과 같은 모양으로 바꾼다.
// GitHub Actions(scripts/mcp-snapshot.ts)가 3시간마다 이걸로 data/mrt-snapshot.json 을 갱신한다.
// 공개 MCP엔 "전 목적지 일괄(bulk-lowest)"이 없어서, 노선별로 받은 최저가를 이전 스냅샷의 bulk-lowest 목록에 덮어쓴다.
// 제휴 마이링크(/v1/mylink)는 파트너 API로만 만들 수 있어 기존 것 중 아직 유효한 것만 남긴다.
import { snapshotKey, type Snapshot } from './client';

export interface RawDeal {
  fromCity: string; toCity: string; period: number | null; departureDate: string; returnDate: string | null;
  totalPrice: number; airline: string | null; transfer: number | null; averagePrice: number | null;
}

interface McpFareItem { departureDate?: string; returnDate?: string | null; airline?: string | null; totalPrice?: number | null }

export const ORIGIN = 'ICN';
export const MCP_SOURCE = 'mcp';

export function parseFareCalendar(result: unknown, opts: { to: string; period: number }): RawDeal[] {
  const r = result as { success?: boolean; result?: { items?: McpFareItem[] } } | null;
  if (!r || r.success === false || !r.result || !Array.isArray(r.result.items)) {
    throw new Error(`flightsFareCalendar ${opts.to} p=${opts.period}: 응답 형식 오류`);
  }
  const byDate = new Map<string, RawDeal>();
  for (const it of r.result.items) {
    if (!it.departureDate || typeof it.totalPrice !== 'number' || it.totalPrice <= 0) continue;
    const prev = byDate.get(it.departureDate);
    if (prev && prev.totalPrice <= it.totalPrice) continue;
    byDate.set(it.departureDate, {
      fromCity: ORIGIN, toCity: opts.to, period: opts.period,
      departureDate: it.departureDate, returnDate: it.returnDate ?? null,
      totalPrice: it.totalPrice, airline: it.airline ?? null, transfer: null, averagePrice: null,
    });
  }
  return [...byDate.values()].sort((a, b) => a.departureDate.localeCompare(b.departureDate));
}

// 파트너 API fare-query-landing-url 이 돌려주던 것과 같은 형식
export function landingUrl(to: string, dep: string, ret: string): string {
  return `https://air-web.myrealtrip.com/results?trip=A.${ORIGIN}.A.${to}.${dep}%2FA.${to}.A.${ORIGIN}.${ret}&adult=1&tripType=ROUND_TRIP`;
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const BULK = '/v1/products/flight/calendar/bulk-lowest';
const WINDOW = '/v1/products/flight/calendar/window';
const CALENDAR = '/v1/products/flight/calendar';
const LANDING = '/v1/products/flight/fare-query-landing-url';
const DETAIL_PERIOD = 5; // 상세 페이지 180일 그래프는 5일 여행 기준(app/d/[iata])
const CALENDAR_DAYS = 6; // 날짜 검색 선택 범위(오늘~+5일) — scripts/mrt-snapshot.ts 와 같게

export type FreshFares = Record<string, Record<number, RawDeal[]>>;

export function mergeMcpSnapshot(
  prev: Snapshot,
  fresh: FreshFares,
  opts: { today: string; generatedAt: string; calendarCodes: string[] },
): Snapshot & { source: string } {
  const { today } = opts;
  const upcoming = (rows: RawDeal[]) => rows.filter(d => d.departureDate >= today);
  const entries: Record<string, unknown> = {};

  // 이전 항목 복사 + 지난 날짜 정리
  const pastDate = /(\d{4}-\d{2}-\d{2})/;
  for (const [k, v] of Object.entries(prev.entries)) {
    const path = k.split('|')[0];
    if (Array.isArray(v) && (path === BULK || path === WINDOW || path === CALENDAR)) {
      entries[k] = upcoming(v as RawDeal[]);
    } else if (path === LANDING || path === '/v1/mylink') {
      const m = k.match(pastDate);
      if (m && m[1] < today) continue;
      entries[k] = v;
    } else {
      entries[k] = v;
    }
  }

  const calendarCodes = new Set(opts.calendarCodes);
  const periods = new Set<number>();
  for (const byPeriod of Object.values(fresh)) for (const p of Object.keys(byPeriod)) periods.add(Number(p));

  for (const p of periods) {
    const key = snapshotKey(BULK, { depCityCd: ORIGIN, period: p });
    const list = [...((entries[key] as RawDeal[] | undefined) ?? [])];
    for (const [code, byPeriod] of Object.entries(fresh)) {
      const rows = upcoming(byPeriod[p] ?? []);
      if (rows.length === 0) continue;
      const cheapest = rows.reduce((a, b) => (b.totalPrice < a.totalPrice ? b : a));
      const i = list.findIndex(d => d.toCity === code);
      const merged = { ...cheapest, averagePrice: i >= 0 ? list[i].averagePrice : null };
      if (i >= 0) list[i] = merged; else list.push(merged);
    }
    entries[key] = list;
  }

  for (const [code, byPeriod] of Object.entries(fresh)) {
    for (const [pStr, all] of Object.entries(byPeriod)) {
      const p = Number(pStr);
      const rows = upcoming(all);
      if (rows.length === 0) continue;
      if (p === DETAIL_PERIOD) {
        entries[snapshotKey(WINDOW, { depCityCd: ORIGIN, arrCityCd: code, period: p })] = rows;
        const cheapest = rows.reduce((a, b) => (b.totalPrice < a.totalPrice ? b : a));
        if (cheapest.returnDate) {
          entries[snapshotKey(LANDING, { adult: 1, depAirportCd: ORIGIN, arrAirportCd: code, tripTypeCd: 'RT', depDate: cheapest.departureDate, arrDate: cheapest.returnDate })] =
            landingUrl(code, cheapest.departureDate, cheapest.returnDate);
        }
      }
      if (calendarCodes.has(code)) {
        const end = addDays(today, CALENDAR_DAYS);
        entries[snapshotKey(CALENDAR, { depCityCd: ORIGIN, arrCityCd: code, period: p })] = rows.filter(d => d.departureDate <= end);
      }
    }
  }

  return { generatedAt: opts.generatedAt, source: MCP_SOURCE, entries };
}

// 배포본이 저장소의 최신 스냅샷을 받아 왔을 때, 번들보다 새것일 때만 쓴다.
export function pickNewerSnapshot(bundled: Snapshot, live: unknown): Snapshot | null {
  const s = live as Partial<Snapshot> | null;
  if (!s || typeof s !== 'object' || typeof s.generatedAt !== 'string' || !s.entries || typeof s.entries !== 'object') return null;
  if (bundled.generatedAt && s.generatedAt <= bundled.generatedAt) return null;
  return s as Snapshot;
}
