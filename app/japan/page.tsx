import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getBulkLowest, getCalendarWindow, ORIGIN } from '@/lib/mrt/flights';
import { getAirportDirectory } from '@/lib/mrt/airports';
import { enrichDeal, dedupeByDestinationName } from '@/lib/deals';
import { selectJapanDeals } from '@/lib/japan';
import { FilterBar } from '@/components/FilterBar';
import { DestinationCard } from '@/components/DestinationCard';
import type { EnrichedDeal } from '@/lib/mrt/types';
import { snapshotGeneratedAt } from '@/lib/mrt/client';
import { formatCheckedAt } from '@/lib/format';

export const revalidate = 1800; // 스냅샷은 3시간마다 갱신(GitHub Actions), 화면은 30분마다 다시 만든다

// 토스 미니앱 "일본 항공권 최저가"(콘솔 53189)가 여는 페이지. 이름이 검색어와 같아야 토스 검색 유입이 붙는다.
export const metadata: Metadata = {
  title: { absolute: '일본 항공권 최저가' },
  description: '서울(인천) 출발 일본 왕복 항공권 최저가. 도쿄·오사카·후쿠오카·삿포로·오키나와·나고야까지 지금 가장 싼 순서로.',
};

export default async function JapanPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; maxPrice?: string }>;
}) {
  const sp = await searchParams;
  const period = Number(sp.period ?? '5');
  const safePeriod = Number.isInteger(period) && period >= 3 && period <= 7 ? period : 5;
  const maxPrice = sp.maxPrice ? Number(sp.maxPrice) : undefined;

  let deals: EnrichedDeal[] | null = null;
  try {
    const raw = await getBulkLowest(ORIGIN, safePeriod);
    let directory;
    try { directory = await getAirportDirectory(); } catch { directory = undefined; }
    const selected = selectJapanDeals(raw, { maxPrice, directory });
    // 상세(/d/[iata])는 180일 가격표가 있어야 열린다. 스냅샷에 아직 없는 도시는 404 대신 목록에서 뺀다
    // (scripts/mrt-snapshot.ts 가 일본 전 도시를 기록하므로 다음 기록부터 채워짐).
    const hasDetail = await Promise.all(selected.map(d =>
      getCalendarWindow(ORIGIN, d.to, 5).then(w => w.length > 0, () => false)));
    const enriched = await Promise.all(selected.filter((_, i) => hasDetail[i]).map(enrichDeal));
    deals = dedupeByDestinationName(enriched);
  } catch {
    deals = null;
  }

  const checkedAt = formatCheckedAt(await snapshotGeneratedAt());

  const cheapest = deals && deals.length > 0 ? deals[0].price : undefined;

  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-10 pt-6">
      <header className="mb-4">
        <p className="text-[12px] font-semibold tracking-[0.08em] text-ai">인천 ICN 출발 · 왕복</p>
        <h1 className="mt-1 text-[26px] font-extrabold leading-tight tracking-tight">일본 항공권 최저가</h1>
        <p className="mt-1 text-[14px] text-mute">가장 싼 일본 도시부터 보여드려요.</p>
      </header>
      <Suspense><FilterBar basePath="/japan" allowDateMode={false} /></Suspense>
      {checkedAt && (
        <p className="num mt-3 px-1 text-[12px] text-mute">{checkedAt} · 3시간마다 갱신</p>
      )}
      {deals === null ? (
        <p className="mt-8 text-center text-mute">지금은 가격을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>
      ) : deals.length === 0 ? (
        <p className="mt-8 text-center text-mute">이 예산으로 갈 수 있는 일본 항공권이 없어요. 예산을 올려 보세요.</p>
      ) : (
        <ul className="mt-2 grid gap-2.5">
          {deals.map(d => <li key={d.to}><DestinationCard deal={d} from="japan" cheapestPrice={cheapest} /></li>)}
        </ul>
      )}
      <p className="mt-5 px-1 text-[12px] leading-relaxed text-mute">
        카드 할인가가 섞여 있어 예약 화면 가격이 우선이에요.
      </p>
    </main>
  );
}
