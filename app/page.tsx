import { Suspense } from 'react';
import { getBulkLowest, ORIGIN } from '@/lib/mrt/flights';
import { filterAndSortDeals, enrichDeal } from '@/lib/deals';
import { FilterBar } from '@/components/FilterBar';
import { DestinationCard } from '@/components/DestinationCard';

export const revalidate = 21600;

// Next 15+: searchParams는 Promise → await 필수
export default async function Home({ searchParams }: { searchParams: Promise<{ period?: string; maxPrice?: string }> }) {
  const sp = await searchParams;
  const period = Number(sp.period ?? '5');
  const safePeriod = Number.isInteger(period) && period >= 3 && period <= 7 ? period : 5;
  const maxPrice = sp.maxPrice ? Number(sp.maxPrice) : undefined;

  let deals;
  try {
    const raw = await getBulkLowest(ORIGIN, safePeriod);
    deals = await Promise.all(filterAndSortDeals(raw, maxPrice).map(enrichDeal));
  } catch {
    deals = null;
  }

  return (
    <main className="mx-auto max-w-2xl p-4">
      <h1 className="mb-3 text-xl font-bold">서울 출발, 지금 어디가 싸지?</h1>
      <Suspense><FilterBar /></Suspense>
      {deals === null ? (
        <p className="mt-8 text-center text-slate-500">지금은 가격을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>
      ) : (
        <div className="mt-4 grid gap-3">
          {deals.slice(0, 50).map(d => <DestinationCard key={d.to} deal={d} />)}
        </div>
      )}
    </main>
  );
}
