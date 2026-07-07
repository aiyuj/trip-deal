# 목적지 이름 완전성 + 날짜 지정 검색 + 날씨 표시 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** trip-deal 앱에 (A) 모든 도착지에 대한 한글 이름 표시, (B) 특정 날짜 지정 항공권 검색, (C) 목적지 날씨(기온) 표시 세 기능을 추가한다.

**Architecture:** 기존 `lib/mrt/*` 패턴을 그대로 따른다. 이름 해석은 MRT 공항 전체 목록 API를 새 래퍼로 감싸 캐싱하고, 기존 정적 `destinations` 등록 정보에 없을 때 폴백으로 사용한다. 날짜 검색은 등록된 목적지 목록에 대해 노선별 캘린더 API를 병렬 호출하는 새 오케스트레이터로 구현한다. 날씨는 MRT와 무관한 별도 무료 API(Open-Meteo)를 직접 `fetch`로 호출하는 독립 모듈로 만들고, 기존 `enrichDeal`에 얹어 카드/상세페이지에 자연스럽게 흘러가게 한다.

**Tech Stack:** 기존과 동일 — Next.js 16 / React 19 / Tailwind v4 / Vitest / Playwright. 신규 외부 의존성 없음(Open-Meteo는 순수 `fetch`, 키 불필요).

## Global Constraints

- `MRT_API_KEY`는 서버 전용, 클라이언트 번들에 노출 금지 — 이번 작업의 모든 신규 코드도 서버 컴포넌트/route 내에서만 실행.
- 모든 MRT 호출은 `lib/mrt/*`의 `mrtPost`를 통과 (Open-Meteo는 MRT가 아니므로 예외 — 직접 `fetch` 사용).
- 항공 캘린더류 API는 분당 1,000건 한도.
- 빌드/개발은 `npm run build` / `npm run dev` (webpack 고정, Turbopack 사용 금지 — 한글 경로 크래시).
- 페이지 `params`/`searchParams`는 `Promise` → `await` 필수 (Next 16).
- Conventional Commits (`feat:`, `test:`, `chore:` 등).
- 신규 실패는 항상 "있으면 보여주고 없으면 조용히 생략" — 전체 페이지를 절대 죽이지 않음(try/catch로 감싸고 실패 시 해당 정보만 생략).

---

### Task 1: 공항 전체 목록 API 래퍼 + 목적지 이름 해석 헬퍼

**Files:**
- Create: `lib/mrt/airports.ts`, `test/mrt/airports.test.ts`
- Modify: `lib/deals.ts` (신규 함수 추가, 기존 함수는 아직 안 건드림 — Task 2에서 건드림)
- Test: `test/deals.test.ts` (신규 함수 테스트 추가)

**Interfaces:**
- Consumes: `mrtPost` (기존, `lib/mrt/client.ts`).
- Produces:
  - `async function getAirportDirectory(): Promise<Record<string, { koName: string; countryName: string | null }>>`
  - `async function resolveDestinationName(code: string): Promise<{ koName: string; countryName: string | null }>`

- [ ] **Step 1: 실패 테스트 작성 (`test/mrt/airports.test.ts`)**

```ts
import { describe, it, expect, vi } from 'vitest';
import * as client from '@/lib/mrt/client';
import { getAirportDirectory } from '@/lib/mrt/airports';

describe('getAirportDirectory', () => {
  it('maps airport list response to code -> name lookup', async () => {
    vi.spyOn(client, 'mrtPost').mockResolvedValue({
      airports: [
        { airport: { code: 'HIJ', koName: '히로시마', enName: 'Hiroshima' }, country: { koName: '일본' } },
        { airport: { code: 'ICN', koName: '인천', enName: 'Incheon' }, country: { koName: '대한민국' } },
      ],
      page: 0, size: 10000,
    } as never);
    const dir = await getAirportDirectory();
    expect(dir.HIJ).toEqual({ koName: '히로시마', countryName: '일본' });
    expect(dir.ICN).toEqual({ koName: '인천', countryName: '대한민국' });
  });

  it('skips entries with no koName', async () => {
    vi.spyOn(client, 'mrtPost').mockResolvedValue({
      airports: [{ airport: { code: 'XXX' } }],
      page: 0, size: 10000,
    } as never);
    const dir = await getAirportDirectory();
    expect(dir.XXX).toBeUndefined();
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npm test -- airports`
Expected: FAIL (`Cannot find module '@/lib/mrt/airports'`)

- [ ] **Step 3: 구현 (`lib/mrt/airports.ts`)**

```ts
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
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npm test -- airports`
Expected: PASS (2 tests)

- [ ] **Step 5: `resolveDestinationName` 실패 테스트 추가 (`test/deals.test.ts`에 추가)**

기존 `test/deals.test.ts` 맨 아래에 추가:

```ts
import { resolveDestinationName } from '@/lib/deals';
import * as airports from '@/lib/mrt/airports';

describe('resolveDestinationName', () => {
  it('uses the static destinations entry when present', async () => {
    const r = await resolveDestinationName('NRT');
    expect(r).toEqual({ koName: '도쿄', countryName: '일본' });
  });

  it('falls back to the airport directory when not in static destinations', async () => {
    vi.spyOn(airports, 'getAirportDirectory').mockResolvedValue({
      HIJ: { koName: '히로시마', countryName: '일본' },
    });
    const r = await resolveDestinationName('HIJ');
    expect(r).toEqual({ koName: '히로시마', countryName: '일본' });
  });

  it('falls back to the IATA code when neither source has it', async () => {
    vi.spyOn(airports, 'getAirportDirectory').mockResolvedValue({});
    const r = await resolveDestinationName('ZZZ');
    expect(r).toEqual({ koName: 'ZZZ', countryName: null });
  });

  it('falls back to the IATA code when the airport directory call throws', async () => {
    vi.spyOn(airports, 'getAirportDirectory').mockRejectedValue(new Error('boom'));
    const r = await resolveDestinationName('ZZZ');
    expect(r).toEqual({ koName: 'ZZZ', countryName: null });
  });
});
```

Add `vi` to the existing `import { describe, it, expect } from 'vitest';` line at the top of `test/deals.test.ts` so it reads `import { describe, it, expect, vi } from 'vitest';`.

- [ ] **Step 6: 테스트 실패 확인**

Run: `npm test -- deals`
Expected: FAIL (`resolveDestinationName is not a function` or similar)

- [ ] **Step 7: 구현 (`lib/deals.ts`에 추가, 기존 함수는 그대로 둠)**

`lib/deals.ts` 상단 import에 `getAirportDirectory` 추가, 파일 하단에 새 함수 추가:

```ts
import { getAirportDirectory } from '@/lib/mrt/airports';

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
```

- [ ] **Step 8: 테스트 통과 확인**

Run: `npm test -- deals airports`
Expected: PASS (기존 테스트 포함 전부)

- [ ] **Step 9: 빌드·Commit**

Run: `npm run build`
Expected: 성공 (아직 `enrichDeal`은 안 바꿨으므로 기존 동작 그대로)

```bash
git add lib/mrt/airports.ts lib/deals.ts test/mrt/airports.test.ts test/deals.test.ts
git commit -m "feat: add MRT airport directory and destination name fallback resolver"
```

---

### Task 2: `enrichDeal`을 async로 전환 + 이름 해석 적용 + 호출부 갱신

**Files:**
- Modify: `lib/deals.ts`, `test/deals.test.ts`, `app/page.tsx`, `app/theme/[slug]/page.tsx`, `app/d/[iata]/page.tsx`

**Interfaces:**
- Consumes: `resolveDestinationName` (Task 1).
- Produces: `async function enrichDeal(deal: FlightDeal): Promise<EnrichedDeal>` (기존 동기 함수를 async로 교체 — 시그니처가 바뀌므로 모든 호출부 갱신 필요).

- [ ] **Step 1: 기존 `enrichDeal` 테스트를 async로 갱신 (`test/deals.test.ts`)**

`describe('enrichDeal', ...)` 블록을 아래로 교체:

```ts
describe('enrichDeal', () => {
  it('joins destination name and season tags', async () => {
    const e = await enrichDeal(mk('NRT', 260000));
    expect(e.destinationName).toBe('도쿄');
    expect(e.seasonTags.length).toBeGreaterThan(0);
  });
  it('falls back to the airport directory, then IATA code, when unknown', async () => {
    vi.spyOn(airports, 'getAirportDirectory').mockResolvedValue({});
    const e = await enrichDeal(mk('ZZZ', 100000));
    expect(e.destinationName).toBe('ZZZ');
    expect(e.seasonTags).toEqual([]);
  });
});
```

(이 블록은 `resolveDestinationName`을 다루는 `describe` 블록보다 위, 파일 중간에 이미 있는 기존 위치 그대로 교체하면 됨. `vi.spyOn(airports, 'getAirportDirectory')`가 여러 테스트에서 반복되므로 mock이 테스트 간 누수되지 않도록, 파일 최상단 import 줄을 `import { describe, it, expect, vi, afterEach } from 'vitest';`로 수정하고, 마지막 import문 다음 줄에 `afterEach(() => vi.restoreAllMocks());`를 추가한다.)

- [ ] **Step 2: 테스트 실패 확인**

Run: `npm test -- deals`
Expected: FAIL (`enrichDeal(...)`가 Promise를 반환하므로 `e.destinationName`이 undefined)

- [ ] **Step 3: `enrichDeal` 구현 교체 (`lib/deals.ts`)**

기존:
```ts
export function enrichDeal(deal: FlightDeal): EnrichedDeal {
  const dest = destinations[deal.to];
  return {
    ...deal,
    destinationName: dest?.koName ?? deal.to,
    countryName: dest?.countryName ?? null,
    emoji: dest?.emoji ?? null,
    seasonTags: seasons[deal.to] ?? [],
  };
}
```

교체:
```ts
export async function enrichDeal(deal: FlightDeal): Promise<EnrichedDeal> {
  const dest = destinations[deal.to];
  const resolved = await resolveDestinationName(deal.to);
  return {
    ...deal,
    destinationName: resolved.koName,
    countryName: resolved.countryName,
    emoji: dest?.emoji ?? null,
    seasonTags: seasons[deal.to] ?? [],
  };
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npm test -- deals`
Expected: PASS

- [ ] **Step 5: 호출부 갱신 — `app/page.tsx`**

`deals = filterAndSortDeals(raw, maxPrice).map(enrichDeal);` 줄을:

```ts
deals = await Promise.all(filterAndSortDeals(raw, maxPrice).map(enrichDeal));
```

로 교체.

- [ ] **Step 6: 호출부 갱신 — `app/theme/[slug]/page.tsx`**

`deals = filterAndSortDeals(raw, theme.maxPrice).map(enrichDeal);` 줄을:

```ts
deals = await Promise.all(filterAndSortDeals(raw, theme.maxPrice).map(enrichDeal));
```

로 교체.

- [ ] **Step 7: 호출부 갱신 — `app/d/[iata]/page.tsx` (이름 해석 통일)**

이 파일은 `enrichDeal`을 쓰지 않고 `dest?.koName ?? iata`로 직접 이름을 구하는 2곳(`generateMetadata`, `Detail` 컴포넌트)이 있음. 둘 다 `resolveDestinationName`으로 교체해 694개 전체 목적지에서도 이름이 나오게 한다.

`import { destinations } from '@/data/destinations';` 아래에 추가:
```ts
import { resolveDestinationName } from '@/lib/deals';
```

`generateMetadata`의 `const d = destinations[iata]; const name = d?.koName ?? iata;` 2줄을:
```ts
const { koName: name } = await resolveDestinationName(iata);
```
로 교체.

`Detail` 컴포넌트 안의 `const name = dest?.koName ?? iata;` 줄을:
```ts
const { koName: name } = await resolveDestinationName(iata);
```
로 교체. (`dest` 변수 자체는 `emoji`/`regionId` 조회에 계속 쓰이므로 그대로 둔다.)

- [ ] **Step 8: 빌드·전체 테스트·Commit**

Run: `npm run build && npm test`
Expected: 빌드 성공, 전체 테스트 PASS

```bash
git add lib/deals.ts test/deals.test.ts app/page.tsx "app/theme/[slug]/page.tsx" "app/d/[iata]/page.tsx"
git commit -m "feat: resolve destination names for any airport via MRT airport directory fallback"
```

---

### Task 3: 날짜 지정 최저가 조회 (`getPriceForDate` + `getDealsForDate`)

**Files:**
- Modify: `lib/mrt/flights.ts`, `lib/deals.ts`
- Test: `test/mrt/flights.test.ts`, `test/deals.test.ts`

**Interfaces:**
- Consumes: `mrtPost` (기존), `destinations` (기존, `data/destinations.ts`).
- Produces:
  - `async function getPriceForDate(depCityCd: string, arrCityCd: string, date: string, period: number): Promise<FlightDeal | null>`
  - `async function getDealsForDate(date: string, period: number): Promise<FlightDeal[]>`

- [ ] **Step 1: `getPriceForDate` 실패 테스트 추가 (`test/mrt/flights.test.ts`)**

파일 하단에 추가:

```ts
import { getPriceForDate } from '@/lib/mrt/flights';

describe('getPriceForDate', () => {
  it('returns the deal matching the requested departure date', async () => {
    vi.spyOn(client, 'mrtPost').mockResolvedValue([
      { fromCity: 'ICN', toCity: 'BKK', departureDate: '2026-08-15', returnDate: '2026-08-19',
        totalPrice: 300000, averagePrice: 350000, airline: '7C', transfer: 0, period: 5 },
      { fromCity: 'ICN', toCity: 'BKK', departureDate: '2026-08-16', returnDate: '2026-08-20',
        totalPrice: 310000, averagePrice: 350000, airline: '7C', transfer: 0, period: 5 },
    ] as never);
    const deal = await getPriceForDate('ICN', 'BKK', '2026-08-15', 5);
    expect(deal).toMatchObject({ to: 'BKK', departureDate: '2026-08-15', price: 300000 });
  });

  it('returns null when no entry matches the requested date', async () => {
    vi.spyOn(client, 'mrtPost').mockResolvedValue([
      { fromCity: 'ICN', toCity: 'BKK', departureDate: '2026-08-16', returnDate: '2026-08-20',
        totalPrice: 310000, averagePrice: null, airline: '7C', transfer: 0, period: 5 },
    ] as never);
    const deal = await getPriceForDate('ICN', 'BKK', '2026-08-15', 5);
    expect(deal).toBeNull();
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npm test -- flights`
Expected: FAIL (`getPriceForDate is not a function`)

- [ ] **Step 3: 구현 (`lib/mrt/flights.ts`에 추가)**

파일 하단에 추가:

```ts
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
```

(`endDate`를 `date`+1일로 넘기는 이유: MRT 문서상 `endDate`는 "startDate보다 이후여야 함"이라고 되어 있어 동일값을 허용하지 않을 위험이 있음 — 하루 뒤로 넘기고 응답에서 정확히 원하는 날짜만 골라낸다.)

- [ ] **Step 4: 테스트 통과 확인**

Run: `npm test -- flights`
Expected: PASS (4 tests: 기존 2개 + 신규 2개)

- [ ] **Step 5: `getDealsForDate` 실패 테스트 추가 (`test/deals.test.ts`)**

파일 하단에 추가:

```ts
import { getDealsForDate } from '@/lib/deals';
import * as flights from '@/lib/mrt/flights';

describe('getDealsForDate', () => {
  it('collects deals across all registered destinations for the given date', async () => {
    vi.spyOn(flights, 'getPriceForDate').mockImplementation(async (_dep, arr, date) => (
      arr === 'NRT' ? { from: 'ICN', to: 'NRT', departureDate: date, returnDate: null, price: 200000, averagePrice: null, airline: null, transfer: null, period: 5 } : null
    ));
    const deals = await getDealsForDate('2026-08-15', 5);
    expect(deals).toHaveLength(1);
    expect(deals[0]).toMatchObject({ to: 'NRT', departureDate: '2026-08-15' });
  });

  it('omits destinations whose lookup rejects instead of throwing', async () => {
    vi.spyOn(flights, 'getPriceForDate').mockImplementation(async (_dep, arr) => {
      if (arr === 'NRT') throw new Error('boom');
      return null;
    });
    const deals = await getDealsForDate('2026-08-15', 5);
    expect(deals).toEqual([]);
  });
});
```

- [ ] **Step 6: 테스트 실패 확인**

Run: `npm test -- deals`
Expected: FAIL (`getDealsForDate is not a function`)

- [ ] **Step 7: 구현 (`lib/deals.ts`에 추가)**

상단 import에 `getPriceForDate`, `ORIGIN` 추가:
```ts
import { getPriceForDate, ORIGIN } from '@/lib/mrt/flights';
```

파일 하단에 추가:
```ts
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
```

- [ ] **Step 8: 테스트 통과 확인**

Run: `npm test -- deals flights`
Expected: PASS (전체)

- [ ] **Step 9: 빌드·Commit**

Run: `npm run build && npm test`
Expected: 성공

```bash
git add lib/mrt/flights.ts lib/deals.ts test/mrt/flights.test.ts test/deals.test.ts
git commit -m "feat: add date-specific price lookup across registered destinations"
```

---

### Task 4: FilterBar 기간/날짜 모드 토글 + 홈 페이지 날짜 모드 연결

**Files:**
- Modify: `components/FilterBar.tsx`, `app/page.tsx`
- Test: `test/components/DestinationCard.test.tsx`는 변경 없음 (FilterBar는 기존에 전용 테스트 파일이 없음 — 신규로 만들지 않고 `app/page.tsx`를 통한 빌드 성공 + 기존 E2E로 회귀 검증. 별도 컴포넌트 테스트가 필요하면 이 태스크의 Step 2a에서 추가)

**Interfaces:**
- Consumes: `getDealsForDate` (Task 3), `getBulkLowest` (기존), `filterAndSortDeals`/`enrichDeal` (기존, Task 2에서 async가 됨).
- Produces: `<FilterBar />` (모드 토글 포함), 홈 페이지가 `mode=date&date=YYYY-MM-DD` 쿼리로 날짜 지정 검색을 렌더.

- [ ] **Step 1: FilterBar에 모드 토글 추가**

`components/FilterBar.tsx` 전체를 아래로 교체:

```tsx
'use client';
import { useRouter, useSearchParams } from 'next/navigation';

const PRICES = [{ label: '~20만', v: 200000 }, { label: '~30만', v: 300000 }, { label: '~50만', v: 500000 }, { label: '전체', v: 0 }];

export function FilterBar() {
  const router = useRouter();
  const sp = useSearchParams();
  const mode = sp.get('mode') === 'date' ? 'date' : 'period';
  const period = sp.get('period') ?? '5';
  const maxPrice = sp.get('maxPrice') ?? '0';
  const date = sp.get('date') ?? '';

  const update = (k: string, v: string) => {
    const next = new URLSearchParams(sp.toString());
    if (v === '0' && k === 'maxPrice') next.delete('maxPrice'); else next.set(k, v);
    router.push(`/?${next.toString()}`);
  };

  const switchMode = (nextMode: 'period' | 'date') => {
    const next = new URLSearchParams(sp.toString());
    next.set('mode', nextMode);
    router.push(`/?${next.toString()}`);
  };

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3 text-sm">
      <span className="font-medium">🛩 서울 출발</span>
      <div className="flex overflow-hidden rounded-lg border text-xs">
        <button
          type="button"
          className={`px-2 py-1 ${mode === 'period' ? 'bg-blue-600 text-white' : 'bg-white'}`}
          onClick={() => switchMode('period')}
        >
          기간으로 찾기
        </button>
        <button
          type="button"
          className={`px-2 py-1 ${mode === 'date' ? 'bg-blue-600 text-white' : 'bg-white'}`}
          onClick={() => switchMode('date')}
        >
          날짜로 찾기
        </button>
      </div>
      {mode === 'period' ? (
        <>
          <label>기간
            <select className="ml-1 rounded border px-2 py-1" value={period} onChange={e => update('period', e.target.value)}>
              {[3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n}일</option>)}
            </select>
          </label>
          <label>예산
            <select className="ml-1 rounded border px-2 py-1" value={maxPrice} onChange={e => update('maxPrice', e.target.value)}>
              {PRICES.map(p => <option key={p.v} value={p.v}>{p.label}</option>)}
            </select>
          </label>
        </>
      ) : (
        <label>날짜
          <input
            type="date"
            className="ml-1 rounded border px-2 py-1"
            value={date}
            onChange={e => update('date', e.target.value)}
          />
        </label>
      )}
    </div>
  );
}
```

- [ ] **Step 2: 홈 페이지에 날짜 모드 분기 추가 (`app/page.tsx`)**

전체를 아래로 교체:

```tsx
import { Suspense } from 'react';
import { getBulkLowest, ORIGIN } from '@/lib/mrt/flights';
import { filterAndSortDeals, enrichDeal, getDealsForDate } from '@/lib/deals';
import { FilterBar } from '@/components/FilterBar';
import { DestinationCard } from '@/components/DestinationCard';
import type { EnrichedDeal } from '@/lib/mrt/types';

export const revalidate = 21600;

// Next 15+: searchParams는 Promise → await 필수
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; period?: string; maxPrice?: string; date?: string }>;
}) {
  const sp = await searchParams;
  const mode = sp.mode === 'date' ? 'date' : 'period';
  const period = Number(sp.period ?? '5');
  const safePeriod = Number.isInteger(period) && period >= 3 && period <= 7 ? period : 5;
  const maxPrice = sp.maxPrice ? Number(sp.maxPrice) : undefined;

  let deals: EnrichedDeal[] | null = null;
  let needsDate = false;

  if (mode === 'date') {
    if (!sp.date) {
      needsDate = true;
    } else {
      try {
        const raw = await getDealsForDate(sp.date, safePeriod);
        deals = await Promise.all(filterAndSortDeals(raw, maxPrice).map(enrichDeal));
      } catch {
        deals = null;
      }
    }
  } else {
    try {
      const raw = await getBulkLowest(ORIGIN, safePeriod);
      deals = await Promise.all(filterAndSortDeals(raw, maxPrice).map(enrichDeal));
    } catch {
      deals = null;
    }
  }

  return (
    <main className="mx-auto max-w-2xl p-4">
      <h1 className="mb-3 text-xl font-bold">서울 출발, 지금 어디가 싸지?</h1>
      <Suspense><FilterBar /></Suspense>
      {needsDate ? (
        <p className="mt-8 text-center text-slate-500">날짜를 선택해 주세요.</p>
      ) : deals === null ? (
        <p className="mt-8 text-center text-slate-500">지금은 가격을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>
      ) : (
        <div className="mt-4 grid gap-3">
          {deals.slice(0, 50).map(d => <DestinationCard key={d.to} deal={d} />)}
        </div>
      )}
    </main>
  );
}
```

- [ ] **Step 3: 빌드·전체 테스트·Commit**

Run: `npm run build && npm test`
Expected: 성공. 빌드 로그에서 `/`가 정상 컴파일되는지 확인.

```bash
git add components/FilterBar.tsx app/page.tsx
git commit -m "feat: add date-specific search mode toggle to home feed"
```

---

### Task 5: 날씨 조회 모듈 (`lib/weather.ts`)

**Files:**
- Create: `lib/weather.ts`, `test/weather.test.ts`

**Interfaces:**
- Consumes: 없음 (독립 모듈, Open-Meteo 무료 API 직접 호출).
- Produces:
  - `interface WeatherInfo { tempC: number; isEstimate: boolean }`
  - `async function getWeather(lat: number, lon: number, date: string): Promise<WeatherInfo | null>`

- [ ] **Step 1: 실패 테스트 작성 (`test/weather.test.ts`)**

```ts
import { describe, it, expect, vi, afterEach } from 'vitest';
import { getWeather } from '@/lib/weather';

afterEach(() => vi.unstubAllGlobals());

function isoDaysFromToday(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

describe('getWeather', () => {
  it('uses the forecast API for a near-term date (within 16 days) and rounds the temp', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ daily: { temperature_2m_max: [28.4] } }) });
    vi.stubGlobal('fetch', f);
    const w = await getWeather(13.7563, 100.5018, isoDaysFromToday(3));
    expect(w).toEqual({ tempC: 28, isEstimate: false });
    expect(f.mock.calls[0][0]).toContain('api.open-meteo.com/v1/forecast');
  });

  it('uses the historical-average API for a far-future date (beyond 16 days)', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ daily: { temperature_2m_max: [30] } }) });
    vi.stubGlobal('fetch', f);
    const w = await getWeather(13.7563, 100.5018, isoDaysFromToday(60));
    expect(w).toEqual({ tempC: 30, isEstimate: true });
    expect(f.mock.calls[0][0]).toContain('archive-api.open-meteo.com');
  });

  it('returns null when every request fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    const w = await getWeather(0, 0, isoDaysFromToday(60));
    expect(w).toBeNull();
  });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npm test -- weather`
Expected: FAIL (`Cannot find module '@/lib/weather'`)

- [ ] **Step 3: 구현 (`lib/weather.ts`)**

```ts
export interface WeatherInfo {
  tempC: number;
  isEstimate: boolean;
}

interface DailyMaxResponse {
  daily?: { temperature_2m_max?: number[] };
}

function daysFromToday(dateStr: string): number {
  const target = new Date(`${dateStr}T00:00:00Z`).getTime();
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((target - todayUtc) / 86_400_000);
}

async function fetchForecastTemp(lat: number, lon: number, date: string): Promise<number | null> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max&timezone=auto&start_date=${date}&end_date=${date}`;
  try {
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const json = (await res.json()) as DailyMaxResponse;
    const v = json.daily?.temperature_2m_max?.[0];
    return typeof v === 'number' ? v : null;
  } catch {
    return null;
  }
}

async function fetchHistoricalAverageTemp(lat: number, lon: number, date: string): Promise<number | null> {
  const [, month, day] = date.split('-');
  const thisYear = new Date().getUTCFullYear();
  const years = [1, 2, 3, 4, 5].map(n => thisYear - n);
  const temps = await Promise.all(years.map(async year => {
    const d = `${year}-${month}-${day}`;
    const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max&timezone=auto&start_date=${d}&end_date=${d}`;
    try {
      const res = await fetch(url, { next: { revalidate: 60 * 60 * 24 * 30 } });
      if (!res.ok) return null;
      const json = (await res.json()) as DailyMaxResponse;
      return json.daily?.temperature_2m_max?.[0] ?? null;
    } catch {
      return null;
    }
  }));
  const valid = temps.filter((t): t is number => t !== null);
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

export async function getWeather(lat: number, lon: number, date: string): Promise<WeatherInfo | null> {
  const days = daysFromToday(date);
  if (days >= 0 && days <= 16) {
    const t = await fetchForecastTemp(lat, lon, date);
    return t !== null ? { tempC: Math.round(t), isEstimate: false } : null;
  }
  const t = await fetchHistoricalAverageTemp(lat, lon, date);
  return t !== null ? { tempC: Math.round(t), isEstimate: true } : null;
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npm test -- weather`
Expected: PASS (3 tests)

- [ ] **Step 5: 빌드·Commit**

Run: `npm run build`
Expected: 성공 (아직 아무 페이지도 `getWeather`를 안 씀)

```bash
git add lib/weather.ts test/weather.test.ts
git commit -m "feat: add Open-Meteo weather lookup with forecast/climate-average fallback"
```

---

### Task 6: 날씨를 목적지 데이터·`enrichDeal`·카드·상세페이지에 연결

**Files:**
- Modify: `data/destinations.ts`, `lib/deals.ts`, `lib/mrt/types.ts`, `components/DestinationCard.tsx`, `app/d/[iata]/page.tsx`
- Test: `test/deals.test.ts`, `test/components/DestinationCard.test.tsx`

**Interfaces:**
- Consumes: `getWeather` (Task 5).
- Produces: `EnrichedDeal.weather: WeatherInfo | null` 필드, 카드에 컴팩트 날씨 배지, 상세페이지에 전체 날씨 문구.

- [ ] **Step 1: `data/destinations.ts`에 위경도 추가**

전체를 아래로 교체 (기존 `regionId`/`tnaCity` 값은 그대로 유지, `lat`/`lon`만 추가):

```ts
export const destinations: Record<string, { koName: string; countryName: string; emoji: string; regionId?: number; tnaCity?: string; lat?: number; lon?: number }> = {
  NRT: { koName: '도쿄', countryName: '일본', emoji: '🗼', tnaCity: '도쿄', lat: 35.6762, lon: 139.6503 },
  TYO: { koName: '도쿄', countryName: '일본', emoji: '🗼', tnaCity: '도쿄', lat: 35.6762, lon: 139.6503 },
  KIX: { koName: '오사카', countryName: '일본', emoji: '🏯', tnaCity: '오사카', lat: 34.6937, lon: 135.5023 },
  FUK: { koName: '후쿠오카', countryName: '일본', emoji: '🍜', tnaCity: '후쿠오카', lat: 33.5904, lon: 130.4017 },
  CTS: { koName: '삿포로', countryName: '일본', emoji: '❄️', tnaCity: '삿포로', lat: 43.0618, lon: 141.3545 },
  BKK: { koName: '방콕', countryName: '태국', emoji: '🛕', tnaCity: '방콕', lat: 13.7563, lon: 100.5018 },
  DAD: { koName: '다낭', countryName: '베트남', emoji: '🏝️', tnaCity: '다낭', lat: 16.0544, lon: 108.2022 },
  HAN: { koName: '하노이', countryName: '베트남', emoji: '🍲', tnaCity: '하노이', lat: 21.0285, lon: 105.8542 },
  TPE: { koName: '타이베이', countryName: '대만', emoji: '🥟', tnaCity: '타이베이', lat: 25.0330, lon: 121.5654 },
  HKG: { koName: '홍콩', countryName: '홍콩', emoji: '🌆', tnaCity: '홍콩', lat: 22.3193, lon: 114.1694 },
  SIN: { koName: '싱가포르', countryName: '싱가포르', emoji: '🦁', tnaCity: '싱가포르', lat: 1.3521, lon: 103.8198 },
  CEB: { koName: '세부', countryName: '필리핀', emoji: '🌴', tnaCity: '세부', lat: 10.3157, lon: 123.8854 },
  DPS: { koName: '발리', countryName: '인도네시아', emoji: '🌺', tnaCity: '발리', lat: -8.6500, lon: 115.2167 },
  MFM: { koName: '마카오', countryName: '마카오', emoji: '🎰', tnaCity: '마카오', lat: 22.1987, lon: 113.5439 },
  KUL: { koName: '쿠알라룸푸르', countryName: '말레이시아', emoji: '🕌', tnaCity: '쿠알라룸푸르', lat: 3.1390, lon: 101.6869 },
};
```

- [ ] **Step 2: `EnrichedDeal`에 `weather` 필드 추가 (`lib/mrt/types.ts`)**

```ts
export interface EnrichedDeal extends FlightDeal {
  destinationName: string; // 한글 도시명 (없으면 IATA)
  countryName: string | null;
  emoji: string | null;
  seasonTags: SeasonTag[];
  weather: { tempC: number; isEstimate: boolean } | null;
}
```

- [ ] **Step 3: `enrichDeal` 테스트에 날씨 케이스 추가 (`test/deals.test.ts`)**

`describe('enrichDeal', ...)` 블록에 테스트 2개 추가:

```ts
import * as weather from '@/lib/weather';

it('attaches weather when the destination has coordinates', async () => {
  vi.spyOn(weather, 'getWeather').mockResolvedValue({ tempC: 28, isEstimate: false });
  const e = await enrichDeal(mk('BKK', 300000));
  expect(e.weather).toEqual({ tempC: 28, isEstimate: false });
});

it('leaves weather null when the destination has no coordinates or the lookup fails', async () => {
  vi.spyOn(weather, 'getWeather').mockRejectedValue(new Error('boom'));
  const e = await enrichDeal(mk('BKK', 300000));
  expect(e.weather).toBeNull();
});
```

- [ ] **Step 4: 테스트 실패 확인**

Run: `npm test -- deals`
Expected: FAIL (`e.weather`가 undefined — 타입 에러 또는 assertion 실패)

- [ ] **Step 5: `enrichDeal` 구현에 날씨 연결 (`lib/deals.ts`)**

상단 import에 추가:
```ts
import { getWeather } from '@/lib/weather';
```

`enrichDeal` 함수를 아래로 교체:

```ts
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
```

- [ ] **Step 6: 테스트 통과 확인**

Run: `npm test -- deals`
Expected: PASS

- [ ] **Step 7: `DestinationCard` 테스트 갱신 + 신규 케이스 (`test/components/DestinationCard.test.tsx`)**

기존 `deal` 픽스처에 `weather: null` 필드 추가(타입 만족용):

```ts
const deal: EnrichedDeal = {
  from: 'ICN', to: 'NRT', departureDate: '2026-08-28', returnDate: '2026-09-01',
  price: 266500, averagePrice: null, airline: 'LJ', transfer: 0, period: 5,
  destinationName: '도쿄', countryName: '일본', emoji: '🗼', seasonTags: [{ label: '봄·가을 추천', kind: 'good' }],
  weather: null,
};
```

파일 하단에 테스트 추가:

```ts
it('shows a compact weather badge when weather is present', () => {
  render(<DestinationCard deal={{ ...deal, weather: { tempC: 28, isEstimate: false } }} />);
  expect(screen.getByText(/28°C/)).toBeInTheDocument();
});

it('marks estimated weather distinctly from real forecasts', () => {
  render(<DestinationCard deal={{ ...deal, weather: { tempC: 30, isEstimate: true } }} />);
  expect(screen.getByText(/30°C/)).toBeInTheDocument();
  expect(screen.getByText(/평균/)).toBeInTheDocument();
});

it('renders no weather badge when weather is null', () => {
  render(<DestinationCard deal={deal} />);
  expect(screen.queryByText(/°C/)).not.toBeInTheDocument();
});
```

- [ ] **Step 8: 테스트 실패 확인**

Run: `npm test -- DestinationCard`
Expected: FAIL (배지가 아직 없음)

- [ ] **Step 9: `DestinationCard`에 날씨 배지 추가 (`components/DestinationCard.tsx`)**

`{deal.seasonTags.length > 0 && (...)}` 블록 바로 아래에 추가:

```tsx
{deal.weather && (
  <div className="mt-1 text-xs text-slate-500">
    ☀️ {deal.weather.tempC}°C{deal.weather.isEstimate ? ' (평균)' : ''}
  </div>
)}
```

- [ ] **Step 10: 테스트 통과 확인**

Run: `npm test -- DestinationCard`
Expected: PASS (기존 2개 + 신규 3개)

- [ ] **Step 11: 상세페이지에 날씨 섹션 추가 (`app/d/[iata]/page.tsx`)**

상단 import에 추가:
```ts
import { getWeather } from '@/lib/weather';
```

`const cheapest = deals.length ? ... : null;` 다음 줄에 추가:

```ts
let weatherInfo: Awaited<ReturnType<typeof getWeather>> = null;
if (dest?.lat !== undefined && dest?.lon !== undefined && cheapest) {
  try { weatherInfo = await getWeather(dest.lat, dest.lon, cheapest.departureDate); }
  catch { weatherInfo = null; }
}
```

`{cheapest && (<p className="mt-3 text-lg">...)}` 블록 바로 아래에 추가:

```tsx
{weatherInfo && (
  <p className="mt-1 text-sm text-slate-500">
    ☀️ 출발일 기준 {weatherInfo.tempC}°C{weatherInfo.isEstimate ? ' (과거 평균 기준 추정치)' : ' (실제 예보)'}
  </p>
)}
```

- [ ] **Step 12: 빌드·전체 테스트·E2E·Commit**

Run: `npm run build && npm test`
Expected: 빌드 성공, 전체 유닛 테스트 PASS

Run: `npm run e2e` (Task 11에서 만든 Playwright 스크립트 — `package.json`에서 정확한 스크립트명 확인 후 실행)
Expected: 기존 스모크 1개 여전히 PASS (mock 서버가 `calendar`/날씨 API를 안 막으므로, 날씨 fetch가 실패해도 `enrichDeal`이 null로 처리해 페이지가 깨지지 않는지 확인 — 실패하면 `e2e/mrt-mock-server.mjs`에 Open-Meteo용 mock 라우트나, 테스트 env에서 `getWeather`가 실패해도 무해함을 재확인)

```bash
git add data/destinations.ts lib/mrt/types.ts lib/deals.ts test/deals.test.ts components/DestinationCard.tsx test/components/DestinationCard.test.tsx "app/d/[iata]/page.tsx"
git commit -m "feat: show destination weather on cards and detail page"
```

---

## Self-Review

**1. Spec coverage:**
- A. 목적지 이름 완전성 → Task 1(래퍼·해석 헬퍼) + Task 2(적용) ✅
- B. 날짜 지정 검색 → Task 3(데이터) + Task 4(UI) ✅
- C. 날씨 표시(카드+상세, 예보/평균 분기, 캐싱) → Task 5(모듈) + Task 6(연결) ✅
- 에러 처리 원칙("있으면 보여주고 없으면 조용히 생략") → 모든 태스크에서 try/catch 또는 `Promise.allSettled` 적용 ✅

**2. Placeholder scan:** 없음 — 모든 스텝에 완전한 코드 포함.

**3. Type consistency:** `WeatherInfo`(Task 5) 타입이 `EnrichedDeal.weather`(Task 6)와 필드명(`tempC`, `isEstimate`) 일치 확인. `resolveDestinationName`(Task 1)의 반환 타입 `{ koName, countryName }`이 `enrichDeal`(Task 2)·상세페이지(Task 2 Step 7)에서 구조분해하는 필드명과 일치 확인. `getDealsForDate`(Task 3)가 반환하는 `FlightDeal[]`이 `filterAndSortDeals`(기존)의 입력 타입과 일치 확인.

**주의 사항 (실행 전 확인):**
- Task 6 Step 12의 E2E 재확인은 실행 중 목 서버가 Open-Meteo 도메인을 막지 않으므로 실제 네트워크 호출이 나갈 수 있음 — CI/오프라인 환경에서 실패하면 `enrichDeal`의 try/catch가 `weather: null`로 흡수하는지가 핵심이지, 날씨 자체가 뜨는지를 E2E가 검증할 필요는 없음(이미 Task 6 유닛 테스트가 검증).
