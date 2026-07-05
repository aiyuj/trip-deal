import { notFound } from 'next/navigation';
import { getCalendarWindow } from '@/lib/mrt/flights';
import { destinations } from '@/data/destinations';
import { seasons } from '@/data/seasons';
import { PriceChart } from '@/components/PriceChart';
import { SeasonBadge } from '@/components/SeasonBadge';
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
      {/* Task 8: 숙소/투어 · Task 9: 항공권 보러가기 CTA */}
    </main>
  );
}
