// 맥(등록된 공인 IP)에서 MRT 파트너 API를 호출해 data/mrt-snapshot.json 을 만든다.
// 배포본(Vercel)은 이 파일만 읽는다 — lib/mrt/client.ts 주석 참고.
// 실행: MRT_MODE=record npx tsx scripts/mrt-snapshot.ts   (키는 .env.local 의 MRT_API_KEY)
process.env.MRT_MODE = 'record';

import { beginRecording, flushSnapshot, editRecorded, snapshotKey, MrtApiError } from '@/lib/mrt/client';
import { getBulkLowest, getCalendarWindow, getPriceForDate, ORIGIN } from '@/lib/mrt/flights';
import { getAirportDirectory } from '@/lib/mrt/airports';
import { filterAndSortDeals } from '@/lib/deals';
import { selectJapanDeals } from '@/lib/japan';
import { buildFlightLink } from '@/lib/affiliate';
import { destinations } from '@/data/destinations';

const PERIODS = [3, 4, 5, 6, 7];
const TOP_N = 50; // 홈에서 보여주는 카드 수(app/page.tsx 의 slice(0, 50))
const CONCURRENCY = 4;

function snapshotEntry<T>(apiPath: string, body: unknown): T | null {
  let out: T | null = null;
  editRecorded(snapshotKey(apiPath, body), v => { out = v as T; return v; });
  return out;
}

async function withRetry<T>(label: string, fn: () => Promise<T>): Promise<T | null> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { return await fn(); }
    catch (e) {
      const status = e instanceof MrtApiError ? e.status : 0;
      if (status === 403) throw new Error(`403 — IP 미등록 또는 차단 (${label})`);
      if (attempt === 3) { console.warn(`⚠️ ${label}: ${(e as Error).message}`); return null; }
      await new Promise(r => setTimeout(r, status === 429 ? 3000 * attempt : 800));
    }
  }
  return null;
}

async function mapLimit<T>(items: T[], fn: (t: T) => Promise<void>): Promise<void> {
  let i = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (i < items.length) { const it = items[i++]; await fn(it); }
  }));
}

async function main() {
  if (!process.env.MRT_API_KEY) throw new Error('MRT_API_KEY 없음 — .env.local 을 읽고 실행할 것');
  beginRecording();
  const started = Date.now();
  const codes = new Set<string>(Object.keys(destinations));

  // 1) 기간별 전 목적지 최저가(홈·테마 페이지)
  for (const p of PERIODS) {
    const deals = await withRetry(`bulk-lowest p=${p}`, () => getBulkLowest(ORIGIN, p));
    if (!deals) continue;
    for (const d of filterAndSortDeals(deals).slice(0, TOP_N)) codes.add(d.to);
    for (const d of selectJapanDeals(deals)) codes.add(d.to); // /japan 은 일본 전 도시를 보여주므로 상세도 전부 기록
    console.log(`bulk-lowest p=${p}: ${deals.length}건`);
  }

  // 2) 상세 페이지: 180일 최저가 + 최저가 날짜의 제휴 링크(랜딩 URL → 마이링크)
  let windows = 0, links = 0;
  await mapLimit([...codes], async code => {
    const deals = await withRetry(`window ${code}`, () => getCalendarWindow(ORIGIN, code, 5));
    if (!deals || deals.length === 0) return;
    windows++;
    const cheapest = deals.reduce((a, b) => (a.price < b.price ? a : b));
    if (cheapest.returnDate) {
      await buildFlightLink(code, cheapest.departureDate, cheapest.returnDate); // 실패 시 내부 폴백
      links++;
    }
  });
  console.log(`window ${windows}곳, 제휴 링크 ${links}개`);

  // 3) 날짜 지정 검색(큐레이션 목적지 × 기간). UI가 고를 수 있는 범위(오늘~+5일)를 한 번에 받아 둔다.
  const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const pairs = Object.keys(destinations).flatMap(code => PERIODS.map(p => ({ code, p })));
  await mapLimit(pairs, async ({ code, p }) => {
    await withRetry(`calendar ${code} p=${p}`, () => getPriceForDate(ORIGIN, code, today, p, 6));
  });

  // 4) 공항 사전(큐레이션 밖 목적지 이름). 원본은 1만 곳이라 딜에 나온 코드만 남긴다(매일 커밋되는 파일 크기).
  await withRetry('airports', () => getAirportDirectory());
  const needed = new Set<string>();
  for (const p of PERIODS) {
    const deals = snapshotEntry<{ toCity: string }[]>('/v1/products/flight/calendar/bulk-lowest', { depCityCd: ORIGIN, period: p });
    for (const d of deals ?? []) needed.add(d.toCity);
  }
  editRecorded(snapshotKey('/v1/products/flight/airports', { sort: 'airportKoName', order: 'asc', size: 10000, page: 0 }), v => {
    const r = v as { airports: { airport: { code: string } }[] };
    return { ...r, airports: r.airports.filter(a => needed.has(a.airport?.code)) };
  });

  const { count } = flushSnapshot();
  console.log(`스냅샷 ${count}개 항목, ${Math.round((Date.now() - started) / 1000)}초`);
}

main().catch(e => { console.error(e.message); process.exit(1); });
