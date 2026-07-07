# 목적지 이름 완전성 + 날짜 지정 검색 + 날씨 표시 — Design

작성일: 2026-07-07
관련 프로젝트: `~/Desktop/바코/trip-deal/` (여행지+항공권 추천 웹앱, 라이브 https://trip-deal.vercel.app)
선행 계획: `여행지+항공권 추천 — 구현계획.md` (Task 1~11, 완료됨). 이 설계는 그 위에 얹는 후속 기능.

## 배경

배포 후 사용자 피드백 3건:
1. 도착지 이름이 IATA 코드 약어(예: `HIJ`)로 뜨는 경우가 있어 알아보기 힘듦 — 우리가 정적으로 등록한 15개 목적지(`data/destinations.ts`) 밖의 코드는 폴백으로 코드 그대로 보여주기 때문.
2. 기간(3~7일) 필터만 있고, 특정 날짜를 지정해서 그날 기준 최저가를 찾는 기능이 없음.
3. 목적지의 날씨(기온) 정보가 없어서, 가격만 보고는 "거기 지금 날씨 어떤지" 감이 안 옴.

## Global Constraints (기존 계획에서 계승)

- `MRT_API_KEY`는 서버 전용, 클라이언트 번들에 노출 금지.
- 모든 MRT 호출은 `lib/mrt/*`를 통과.
- 항공 캘린더류 API는 분당 1,000건 한도 — 이번 기능은 병렬 호출이 늘어나므로 이 한도 안에서 설계.
- 신규 외부 서비스(Open-Meteo)는 무료/키 불필요(비상업적 저트래픽 기준) — 별도 계정/키 불필요.

## A. 목적지 이름 완전성

**문제:** `enrichDeal`(`lib/deals.ts`)이 `data/destinations.ts`의 정적 15개 항목에서만 한글명을 찾고, 없으면 IATA 코드를 그대로 `destinationName`으로 씀.

**해결:** MRT의 **공항 전체 목록 API**(`POST /v1/products/flight/airports`, 최대 10,000건, `airport.code`/`airport.koName`/`country.koName` 포함)를 새 래퍼로 감싸서 전체 공항 코드→한글명 맵을 만든다.

- `lib/mrt/airports.ts` (신규):
  - `async function getAirportDirectory(): Promise<Record<string, { koName: string; countryName: string }>>`
  - 내부에서 `mrtPost('/v1/products/flight/airports', { size: 10000, page: 0 }, revalidate)`를 호출하고 `airports[].airport.code` → `{ koName: airport.koName, countryName: country.koName }`로 매핑.
  - `revalidate`는 아주 길게(예: 30일, `60*60*24*30`) — 공항 목록은 거의 안 바뀜.
- `enrichDeal`(`lib/deals.ts`) 이름 해석 순서 변경: **① 우리 정적 `destinations` 등록 항목(이모지·regionId·tnaCity 등 추가 정보 포함) → ② 없으면 `getAirportDirectory()` 결과 → ③ 그래도 없으면 IATA 코드 그대로.** `enrichDeal`을 async로 바꿔야 하므로, 호출부(`app/page.tsx`, `app/theme/[slug]/page.tsx`, `app/d/[iata]/page.tsx`)의 `.map(enrichDeal)`을 `Promise.all(...map(enrichDeal))`로 조정.
- 이 변경은 정적 15개 목록과 무관하게 **전체 694개 목적지**에 적용됨 — 지정 검색(B)·날씨(C)의 "등록된 목적지만" 범위와는 다른, 더 넓은 범위.

## B. 날짜 지정 검색

**UI:** `FilterBar`에 모드 토글 추가 — "기간으로 찾기"(기존) / "날짜로 찾기"(신규). 날짜 모드 선택 시 기간·예산 셀렉트 대신 `<input type="date">` 노출. URL 쿼리에 `mode=date&date=2026-08-15` 형태로 반영(기존 `period`/`maxPrice` 패턴과 동일하게 `useSearchParams`).

**데이터:** 날짜 모드는 `getBulkLowest`(전체 목적지, 기간 기반) 대신, **등록된 목적지 목록**(`data/destinations.ts`, 현재 15개, 이후 계속 늘어남)에 대해 `/v1/products/flight/calendar`(노선별 캘린더, `startDate`/`endDate`/`period` 필요)를 목적지 개수만큼 병렬 호출한다.

- `lib/mrt/flights.ts`에 추가: `async function getPriceForDate(depCityCd: string, arrCityCd: string, date: string, period: number): Promise<FlightDeal | null>` — `startDate`=`date`, `endDate`=`date`(당일 하루만 조회. API가 범위를 요구하면 `date`~`date+0`로 시도, 응답 배열에서 `departureDate === date`인 항목만 추출, 없으면 `null`).
- 신규 오케스트레이터 `lib/deals.ts`에 추가: `async function getDealsForDate(date: string, period: number): Promise<FlightDeal[]>` — `Object.keys(destinations)`를 순회하며 `getPriceForDate('ICN', code, date, period)`를 `Promise.all`로 병렬 호출, `null` 제외하고 반환. (목적지 15개 기준 15건 병렬 호출 — 분당 1,000건 한도에 전혀 안 걸림. 나중에 등록 목적지가 수백 개로 늘면 배치/큐잉 재검토.)
- `app/page.tsx`: `mode === 'date'`면 `getDealsForDate`, 아니면 기존 `getBulkLowest` 경로. 이후 `filterAndSortDeals`+`enrichDeal`은 공통.
- 에러 처리: 일부 목적지 호출이 실패해도 전체를 죽이지 않고 해당 목적지만 결과에서 빠짐(`Promise.allSettled` 사용, 개별 실패는 무시).

## C. 날씨 표시

**데이터 확장:** `data/destinations.ts`의 각 항목에 `lat`/`lon`(위경도) 필드 추가 — 등록된 목적지(B와 동일 범위)에만.

**신규 모듈 `lib/weather.ts`:**
- `interface WeatherInfo { tempC: number; isEstimate: boolean }` — `isEstimate: true`면 과거 평균 기반(실제 예보 아님)임을 UI에서 별도 표기.
- `async function getWeather(lat: number, lon: number, date: string): Promise<WeatherInfo | null>`
  - 오늘부터 16일 이내 날짜 → **Open-Meteo 예보 API** (`https://api.open-meteo.com/v1/forecast?latitude=..&longitude=..&daily=temperature_2m_max&timezone=auto&start_date=..&end_date=..`), `isEstimate: false`.
  - 16일 초과 → **Open-Meteo 과거 기후 API** (`https://archive-api.open-meteo.com/v1/archive`)로 최근 5년치 같은 월/일(±0일, 5번 호출을 `Promise.all`)의 `temperature_2m_max`를 가져와 평균, `isEstimate: true`.
  - 키 불필요, 별도 `lib/mrt/client.ts`를 거치지 않는 완전히 독립된 fetch(별도 파트너 API 아니므로).
- 카드(`DestinationCard`)엔 컴팩트 표시(예: `☀️ 32°C`, 평균치면 `☀️ 32°C(평균)`), 상세페이지(`app/d/[iata]/page.tsx`)엔 라벨 포함 전체 문구.
- 날씨 조회는 목적지에 `lat`/`lon`이 있을 때만 시도, 실패/없음이면 날씨 배지 자체를 안 보여줌(가격 표시엔 영향 없음).
- **캐싱(성능 필수):** 홈 피드에서 카드마다(등록 목적지 최대 15개) 날씨를 붙이면, 먼 미래 날짜는 목적지당 과거 5년 호출(5회)까지 겹쳐 첫 로드에 최대 75건의 외부 호출이 나갈 수 있음. Next의 `fetch` 캐싱을 그대로 활용해 `getWeather` 내부 호출에 긴 `revalidate`를 건다: 예보(16일 이내)는 `revalidate: 3600`(1시간, 예보는 자주 갱신됨), 과거 평균은 `revalidate: 60*60*24*30`(30일, 과거 데이터는 사실상 불변). 첫 콜드 로드만 비용을 치르고 이후는 캐시 히트.

## 에러 처리 원칙 (기존 계획과 동일 기조)

모든 신규 호출은 try/catch로 감싸 실패 시 해당 정보만 생략(전체 페이지를 죽이지 않음). 날씨·이름 확장 둘 다 "있으면 보여주고 없으면 조용히 생략" 원칙.

## 테스트

- `lib/mrt/airports.ts`, `enrichDeal`의 3단계 폴백: 유닛 테스트.
- `getPriceForDate`, `getDealsForDate`: 유닛 테스트(mock `mrtPost`), 일부 실패 시에도 나머지 반환되는지 검증.
- `lib/weather.ts`: 16일 경계 분기(예보 vs 평균) 유닛 테스트, `isEstimate` 플래그 검증.
- 기존 E2E 스모크(Task 11)는 그대로 유지, 필요시 날짜 모드 토글에 대한 스모크 1건 추가는 구현계획 단계에서 판단.

## Out of Scope

- 694개 전체 목적지에 대한 날짜검색·날씨 (등록 목적지 확장으로 점진 대응)
- 강수량·바람 등 기온 외 날씨 지표
- 여러 날짜 비교 UI(달력 히트맵 등) — 이번엔 단일 날짜 선택만
