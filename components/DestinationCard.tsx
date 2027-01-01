import Link from 'next/link';
import type { EnrichedDeal } from '@/lib/mrt/types';
import { formatWon, formatTripDates, formatPriceGap } from '@/lib/format';
import { airlineKoName } from '@/lib/names';
import { SeasonBadge } from './SeasonBadge';

// 탑승권 모양 카드: 왼쪽은 도시·일정, 절취선 오른쪽 칸은 가격.
// from: 상세 페이지의 "← 목록으로"가 돌아갈 목록(BackLink 참고). 홈 카드는 생략.
// cheapestPrice: 목록 최저가. 주면 최저 배지 / "최저보다 +n만"을 보여준다.
export function DestinationCard({ deal, from, cheapestPrice }: { deal: EnrichedDeal; from?: 'japan'; cheapestPrice?: number }) {
  const isCheapest = cheapestPrice !== undefined && deal.price <= cheapestPrice;
  const gap = cheapestPrice !== undefined ? formatPriceGap(deal.price, cheapestPrice) : '';
  const airline = airlineKoName(deal.airline);
  return (
    <Link href={from ? `/d/${deal.to}?from=${from}` : `/d/${deal.to}`}
      className={`flex min-w-0 rounded-2xl bg-card transition active:scale-[0.99] ${isCheapest ? 'ring-2 ring-kin' : 'ring-1 ring-line'}`}>
      <div className="min-w-0 flex-1 px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-[17px] font-bold tracking-tight">{deal.destinationName}</span>
          <span className="num shrink-0 text-[11px] font-semibold tracking-[0.12em] text-mute">{deal.to}</span>
          {isCheapest && <span className="shrink-0 rounded-md bg-kin px-1.5 py-0.5 text-[11px] font-bold text-ink">최저</span>}
        </div>
        <div className="num mt-1 text-[13px] text-ink/80">{formatTripDates(deal.departureDate, deal.returnDate)}</div>
        {(airline || deal.weather) && (
          <div className="mt-0.5 text-[12px] text-mute">
            {airline}
            {airline && deal.weather ? ' · ' : ''}
            {deal.weather && <>{deal.weather.isEstimate ? '평균 ' : ''}{deal.weather.tempC}°C</>}
          </div>
        )}
        {deal.seasonTags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">{deal.seasonTags.map(t => <SeasonBadge key={t.label} tag={t} />)}</div>
        )}
      </div>
      <div className="stub flex w-[128px] shrink-0 flex-col items-end justify-center py-3.5 pl-3 pr-4 text-right">
        <span className="text-[11px] font-medium text-mute">왕복</span>
        <span className="num whitespace-nowrap text-[20px] font-extrabold leading-tight text-ai">
          {formatWon(deal.price).slice(0, -1)}<span className="ml-px text-[14px] font-bold">원</span>
        </span>
        {gap && <span className="num mt-0.5 text-[11px] leading-tight text-mute">{gap}</span>}
      </div>
    </Link>
  );
}
