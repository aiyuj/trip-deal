// 마이리얼트립 공개 MCP(키 불필요)로 data/mrt-snapshot.json 의 항공 가격을 갱신한다. GitHub Actions가 3시간마다 실행.
// 맥 파트너 API 기록(scripts/mrt-snapshot.ts)은 보조 — 그쪽이 돌면 전 목적지 bulk-lowest·제휴 마이링크가 새로 채워진다.
// 실행: npx tsx scripts/mcp-snapshot.ts
// flightsFareCalendar 는 분당 5회 제한(2027-01 실측, 429 retryAfter 60) → 12.5초 간격으로 순서대로 호출.
import { readFileSync, writeFileSync } from 'node:fs';
import { SNAPSHOT_PATH, type Snapshot } from '@/lib/mrt/client';
import { parseFareCalendar, mergeMcpSnapshot, ORIGIN, type FreshFares } from '@/lib/mrt/mcp';
import { JAPAN_AIRPORT_CODES } from '@/lib/japan';
import { destinations } from '@/data/destinations';

const MCP_URL = 'https://mcp-servers.myrealtrip.com/mcp';
const PERIODS = [3, 4, 5, 6, 7];
const GAP_MS = Number(process.env.MCP_GAP_MS ?? 12500);
const SKIP = new Set(['TYO', 'OSA']); // 시티코드 — 목록에서 어차피 제외(lib/deals.ts)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

let last = 0;
async function callTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    const wait = last + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    let res: Response;
    try {
      res = await fetch(MCP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method: 'tools/call', params: { name, arguments: args } }),
        signal: AbortSignal.timeout(60000),
      });
    } catch (e) {
      if (attempt < 3) { await sleep(10000); continue; }
      throw e;
    }
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      let after = 60;
      try { after = Number((await res.json()).retryAfter) || 60; } catch { /* 본문 없음 */ }
      await sleep((after + 2) * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`MCP ${name} HTTP ${res.status}`);
    const json = await res.json() as { result?: { content?: { text?: string }[] }; error?: { message?: string } };
    const text = json.result?.content?.[0]?.text;
    if (!text) throw new Error(`MCP ${name}: 빈 응답 ${json.error?.message ?? ''}`);
    return JSON.parse(text);
  }
}

function kstDate(offsetDays = 0): string {
  return new Date(Date.now() + 9 * 3600 * 1000 + offsetDays * 86400000).toISOString().slice(0, 10);
}

async function main() {
  const started = Date.now();
  const prev = JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf8')) as Snapshot;
  const today = kstDate();
  const curated = Object.keys(destinations);

  // 1순위: 일본 전 공항 + 날짜 검색 목적지 — 5개 기간 전부. 2순위: 나머지 상세 페이지 목적지 — 5일만.
  const full = [...new Set([...JAPAN_AIRPORT_CODES, ...curated])].filter(c => !SKIP.has(c));
  const windowCodes = Object.keys(prev.entries)
    .filter(k => k.startsWith('/v1/products/flight/calendar/window|'))
    .map(k => JSON.parse(k.split('|')[1]).arrCityCd as string);
  const detailOnly = [...new Set(windowCodes)].filter(c => !full.includes(c) && !SKIP.has(c));
  const jobs = [
    ...full.flatMap(code => PERIODS.map(period => ({ code, period }))),
    ...detailOnly.map(code => ({ code, period: 5 })),
  ].slice(0, Number(process.env.MCP_LIMIT ?? Infinity)); // MCP_LIMIT: 로컬 확인용

  const fresh: FreshFares = {};
  let ok = 0, empty = 0, failed = 0;
  // 출발일은 내일부터("Must be after today")
  const departureDate = kstDate(1);
  for (const { code, period } of jobs) {
    try {
      const result = await callTool('flightsFareCalendar', {
        from: ORIGIN, to: code, departureDate, period, transfer: 1, maxResults: 180, airlines: ['*'],
      });
      const rows = parseFareCalendar(result, { to: code, period });
      (fresh[code] ??= {})[period] = rows;
      if (rows.length) ok++; else empty++;
    } catch (e) {
      failed++;
      console.warn(`⚠️ ${code} p=${period}: ${(e as Error).message}`);
    }
  }
  console.log(`MCP 호출 ${jobs.length}건: 성공 ${ok}, 빈 결과 ${empty}, 실패 ${failed}`);
  if (ok === 0) throw new Error('MCP에서 가격을 하나도 못 받음 — 이전 스냅샷 유지');

  const next = mergeMcpSnapshot(prev, fresh, { today, generatedAt: new Date().toISOString(), calendarCodes: curated });
  writeFileSync(SNAPSHOT_PATH, JSON.stringify(next));
  console.log(`스냅샷 ${Object.keys(next.entries).length}개 항목, ${Math.round((Date.now() - started) / 1000)}초`);
  if (failed > jobs.length / 2) { console.error('실패가 절반 넘음'); process.exit(2); }
}

main().catch(e => { console.error(e.message); process.exit(1); });
