import { Suspense } from 'react';
import { getBulkLowest, ORIGIN } from '@/lib/mrt/flights';
import { filterAndSortDeals, enrichDeal, getDealsForDate, dedupeByDestinationName } from '@/lib/deals';
import { FilterBar } from '@/components/FilterBar';
import { DestinationCard } from '@/components/DestinationCard';
import type { EnrichedDeal } from '@/lib/mrt/types';
import { snapshotGeneratedAt } from '@/lib/mrt/client';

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

  const generatedAt = snapshotGeneratedAt();
  const basis = generatedAt ? new Date(generatedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : null;

  return (
    <main className="mx-auto max-w-2xl p-4">
      <h1 className="mb-1 text-xl font-bold">서울 출발, 지금 어디가 싸지?</h1>
      {basis && <p className="mb-3 text-xs text-slate-400">가격 기준 {basis} (매일 갱신)</p>}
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
