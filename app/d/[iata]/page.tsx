import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getCalendarWindow, ORIGIN } from '@/lib/mrt/flights';
import { searchAccommodation } from '@/lib/mrt/accommodation';
import { destinations } from '@/data/destinations';
import { resolveDestinationName } from '@/lib/deals';
import { seasons } from '@/data/seasons';
import { PriceChart } from '@/components/PriceChart';
import { SeasonBadge } from '@/components/SeasonBadge';
import { ProductList } from '@/components/ProductList';
import { OutboundLink } from '@/components/OutboundLink';
import { BackLink } from '@/components/BackLink';
import { buildProductLink, buildFlightLink, flightHomeFallbackUrl } from '@/lib/affiliate';
import { formatKRW, formatDateRange } from '@/lib/format';
import { getWeather } from '@/lib/weather';

export const revalidate = 43200;

export async function generateMetadata({ params }: { params: Promise<{ iata: string }> }): Promise<Metadata> {
  const iata = (await params).iata.toUpperCase();
  const { koName: name } = await resolveDestinationName(iata);
  return { title: `서울출발 ${name} 항공권 최저가`, description: `인천(ICN)에서 ${name} 왕복 항공권 최저가와 언제 가면 싼지, 추천 숙소를 한눈에.` };
}

// Next 15+: params는 Promise → await 필수
export default async function Detail({ params }: { params: Promise<{ iata: string }> }) {
  const iata = (await params).iata.toUpperCase();
  const dest = destinations[iata];
  let deals: Awaited<ReturnType<typeof getCalendarWindow>> = [];
  try { deals = await getCalendarWindow(ORIGIN, iata, 5); } catch { deals = []; }
  if (!dest && deals.length === 0) notFound();

  const cheapest = deals.length ? deals.reduce((a, b) => (a.price < b.price ? a : b)) : null;
  let weatherInfo: Awaited<ReturnType<typeof getWeather>> = null;
  if (dest?.lat !== undefined && dest?.lon !== undefined && cheapest) {
    try { weatherInfo = await getWeather(dest.lat, dest.lon, cheapest.departureDate); }
    catch { weatherInfo = null; }
  }
  const { koName: name } = await resolveDestinationName(iata);

  let stays: Awaited<ReturnType<typeof searchAccommodation>> = [];
  if (dest?.regionId && cheapest?.returnDate) {
    try { stays = await searchAccommodation(dest.regionId, cheapest.departureDate, cheapest.returnDate); }
    catch { stays = []; }
  }

  const flightHref = cheapest?.returnDate
    ? await buildFlightLink(iata, cheapest.departureDate, cheapest.returnDate)
    : flightHomeFallbackUrl();

  return (
    <main className="mx-auto max-w-2xl p-4">
      {cheapest && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
          '@context': 'https://schema.org', '@type': 'Offer', priceCurrency: 'KRW', price: cheapest.price,
          itemOffered: { '@type': 'Trip', name: `서울-${name} 왕복 항공권` },
        }) }} />
      )}
      <Suspense fallback={<Link href="/" className="mb-3 inline-block text-sm text-slate-500 hover:text-slate-700">← 목록으로</Link>}><BackLink /></Suspense>
      <h1 className="text-2xl font-bold">{dest?.emoji ?? '✈️'} {name}</h1>
      {(seasons[iata] ?? []).length > 0 && (
        <div className="mt-2 flex gap-1">{(seasons[iata] ?? []).map(t => <SeasonBadge key={t.label} tag={t} />)}</div>
      )}
      {cheapest && (
        <p className="mt-3 text-lg">지금 왕복 최저 <strong>{formatKRW(cheapest.price)}</strong>
          <span className="ml-1 text-sm text-slate-500">({formatDateRange(cheapest.departureDate, cheapest.returnDate)})</span>
        </p>
      )}
      {weatherInfo && (
        <p className="mt-1 text-sm text-slate-500">
          ☀️ 출발일 기준 {weatherInfo.tempC}°C{weatherInfo.isEstimate ? ' (과거 평균 기준 추정치)' : ' (실제 예보)'}
        </p>
      )}
      <section className="mt-4">
        <h2 className="mb-1 text-sm font-semibold text-slate-600">언제 싸지 (180일 최저가)</h2>
        <PriceChart deals={deals} />
      </section>
      {stays.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-sm font-semibold text-slate-600">이 도시 숙소</h2>
          <ProductList accommodations={stays} linkFor={id => buildProductLink(id)} />
        </section>
      )}
      <div className="mt-6">
        <OutboundLink href={flightHref} label={`${name} 항공권 보러가기 →`} eventName="flight_outbound" />
      </div>
    </main>
  );
}
