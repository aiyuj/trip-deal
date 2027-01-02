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
import { formatWon, formatTripDates } from '@/lib/format';
import { airlineKoName } from '@/lib/names';
import { getWeather } from '@/lib/weather';

export const revalidate = 1800;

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

  const airline = airlineKoName(cheapest?.airline);

  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-40 pt-5">
      {cheapest && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
          '@context': 'https://schema.org', '@type': 'Offer', priceCurrency: 'KRW', price: cheapest.price,
          itemOffered: { '@type': 'Trip', name: `서울-${name} 왕복 항공권` },
        }) }} />
      )}
      <Suspense fallback={<Link href="/" className="inline-block py-1 text-[14px] font-medium text-mute">← 목록으로</Link>}><BackLink /></Suspense>
      <header className="mt-3">
        <p className="num text-[12px] font-semibold tracking-[0.12em] text-ai">ICN → {iata}</p>
        <h1 className="mt-1 text-[28px] font-extrabold leading-tight tracking-tight">{name}</h1>
        {(seasons[iata] ?? []).length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">{(seasons[iata] ?? []).map(t => <SeasonBadge key={t.label} tag={t} />)}</div>
        )}
      </header>

      {cheapest && (
        <div className="mt-4 flex min-w-0 rounded-2xl bg-card ring-2 ring-kin">
          <div className="min-w-0 flex-1 px-4 py-3.5">
            <p className="text-[12px] font-semibold text-mute">가장 싼 날</p>
            <p className="num mt-0.5 text-[15px] font-bold">{formatTripDates(cheapest.departureDate, cheapest.returnDate)}</p>
            {(airline || weatherInfo) && (
              <p className="mt-0.5 text-[12px] text-mute">
                {airline}{airline && weatherInfo ? ' · ' : ''}
                {weatherInfo && <>{weatherInfo.isEstimate ? '예년 평균 ' : '예보 '}{weatherInfo.tempC}°C</>}
              </p>
            )}
          </div>
          <div className="stub flex w-[136px] shrink-0 flex-col items-end justify-center py-3.5 pl-3 pr-4 text-right">
            <span className="text-[11px] font-medium text-mute">왕복 최저</span>
            <span className="num whitespace-nowrap text-[22px] font-extrabold leading-tight text-ai">
              {formatWon(cheapest.price).slice(0, -1)}<span className="ml-px text-[15px] font-bold">원</span>
            </span>
          </div>
        </div>
      )}

      {deals.length > 0 && (
        <section className="mt-4 rounded-2xl bg-card p-4 ring-1 ring-line">
          <h2 className="mb-2 text-[15px] font-bold">언제 가면 쌀까 <span className="ml-1 text-[12px] font-medium text-mute">출발일별 · 180일</span></h2>
          <PriceChart deals={deals} highlightDate={cheapest?.departureDate} />
        </section>
      )}

      {stays.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 flex items-center gap-2 text-[15px] font-bold">이 도시 숙소 <span className="rounded bg-paper px-1.5 py-0.5 text-[11px] font-medium text-mute ring-1 ring-line">제휴 광고</span></h2>
          <ProductList accommodations={stays} linkFor={id => buildProductLink(id)} dest={iata} />
        </section>
      )}

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-card/95 backdrop-blur-sm">
        <div className="mx-auto w-full max-w-xl px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-2.5">
          <p className="mb-2 flex items-center gap-1.5 text-[12px] text-mute">
            <span className="shrink-0 rounded bg-paper px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-line">제휴 광고</span>
            <span className="min-w-0">카드 할인가가 섞여 있어 예약 화면 가격이 우선이에요</span>
          </p>
          <OutboundLink href={flightHref} label={`${name} 항공권 보러가기`} eventName="buy_click" params={{ target: 'flight', dest: iata, fallback: !cheapest?.returnDate }} />
        </div>
      </div>
    </main>
  );
}
