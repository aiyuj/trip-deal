import { notFound } from 'next/navigation';
import { getCalendarWindow } from '@/lib/mrt/flights';
import { searchAccommodation } from '@/lib/mrt/accommodation';
import { destinations } from '@/data/destinations';
import { seasons } from '@/data/seasons';
import { PriceChart } from '@/components/PriceChart';
import { SeasonBadge } from '@/components/SeasonBadge';
import { ProductList } from '@/components/ProductList';
import { formatKRW, formatDateRange } from '@/lib/format';

export const revalidate = 43200;

// Next 15+: params는 Promise → await 필수
export default async function Detail({ params }: { params: Promise<{ iata: string }> }) {
  const iata = (await params).iata.toUpperCase();
  const dest = destinations[iata];
  let deals: Awaited<ReturnType<typeof getCalendarWindow>> = [];
  try { deals = await getCalendarWindow('ICN', iata, 5); } catch { deals = []; }
  if (!dest && deals.length === 0) notFound();

  const cheapest = deals.length ? deals.reduce((a, b) => (a.price < b.price ? a : b)) : null;
  const name = dest?.koName ?? iata;

  let stays: Awaited<ReturnType<typeof searchAccommodation>> = [];
  if (dest?.regionId && cheapest?.returnDate) {
    try { stays = await searchAccommodation(dest.regionId, cheapest.departureDate, cheapest.returnDate); }
    catch { stays = []; }
  }

  return (
    <main className="mx-auto max-w-2xl p-4">
      <h1 className="text-2xl font-bold">{dest?.emoji ?? '✈️'} {name}</h1>
      {(seasons[iata] ?? []).length > 0 && (
        <div className="mt-2 flex gap-1">{(seasons[iata] ?? []).map(t => <SeasonBadge key={t.label} tag={t} />)}</div>
      )}
      {cheapest && (
        <p className="mt-3 text-lg">지금 왕복 최저 <strong>{formatKRW(cheapest.price)}</strong>
          <span className="ml-1 text-sm text-slate-500">({formatDateRange(cheapest.departureDate, cheapest.returnDate)})</span>
        </p>
      )}
      <section className="mt-4">
        <h2 className="mb-1 text-sm font-semibold text-slate-600">언제 싸지 (180일 최저가)</h2>
        <PriceChart deals={deals} />
      </section>
      {stays.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-sm font-semibold text-slate-600">이 도시 숙소</h2>
          {/* TODO(Task 9): buildProductLink(id)로 교체 예정 — lib/affiliate가 아직 없어 임시 링크 사용 */}
          <ProductList accommodations={stays} linkFor={id => `https://www.myrealtrip.com/offers/${id}`} />
        </section>
      )}
      {/* Task 9: 항공권 보러가기 CTA */}
    </main>
  );
}
