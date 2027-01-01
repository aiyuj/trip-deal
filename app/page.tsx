import { Suspense } from 'react';
import { getBulkLowest, ORIGIN } from '@/lib/mrt/flights';
import { filterAndSortDeals, enrichDeal, getDealsForDate, dedupeByDestinationName } from '@/lib/deals';
import { FilterBar } from '@/components/FilterBar';
import { DestinationCard } from '@/components/DestinationCard';
import type { EnrichedDeal } from '@/lib/mrt/types';
import { snapshotGeneratedAt } from '@/lib/mrt/client';
import { formatCheckedAt } from '@/lib/format';

export const revalidate = 1800; // 스냅샷은 3시간마다 갱신(GitHub Actions), 화면은 30분마다 다시 만든다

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
        const enriched = await Promise.all(filterAndSortDeals(raw, maxPrice).map(enrichDeal));
        deals = dedupeByDestinationName(enriched);
      } catch {
        deals = null;
      }
    }
  } else {
    try {
      const raw = await getBulkLowest(ORIGIN, safePeriod);
      const enriched = await Promise.all(filterAndSortDeals(raw, maxPrice).map(enrichDeal));
      deals = dedupeByDestinationName(enriched);
    } catch {
      deals = null;
    }
  }

  const checkedAt = formatCheckedAt(await snapshotGeneratedAt());

  return (
    <main className="mx-auto max-w-2xl p-4">
      <h1 className="mb-1 text-xl font-bold">서울 출발, 지금 어디가 싸지?</h1>
      {checkedAt && <p className="mb-3 text-xs text-slate-400">{checkedAt} · 3시간마다 갱신 · 카드 할인가가 섞여 있어 예약 화면 가격이 우선이에요</p>}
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
