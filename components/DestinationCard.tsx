import Link from 'next/link';
import type { EnrichedDeal } from '@/lib/mrt/types';
import { formatKRW, formatDateRange } from '@/lib/format';
import { SeasonBadge } from './SeasonBadge';

// from: 상세 페이지의 "← 목록으로"가 돌아갈 목록(BackLink 참고). 홈 카드는 생략.
export function DestinationCard({ deal, from }: { deal: EnrichedDeal; from?: 'japan' }) {
  return (
    <Link href={from ? `/d/${deal.to}?from=${from}` : `/d/${deal.to}`} className="block rounded-2xl border p-4 hover:shadow-md transition">
      <div className="flex items-baseline justify-between">
        <span className="text-lg font-semibold">{deal.emoji ?? '✈️'} <span>{deal.destinationName}</span></span>
        <span className="text-lg font-bold">왕복 {formatKRW(deal.price)}~</span>
      </div>
      <div className="mt-1 text-sm text-slate-500">
        {formatDateRange(deal.departureDate, deal.returnDate)}{deal.airline ? ` · ${deal.airline}` : ''}
      </div>
      {deal.seasonTags.length > 0 && (
        <div className="mt-2 flex gap-1">{deal.seasonTags.map(t => <SeasonBadge key={t.label} tag={t} />)}</div>
      )}
      {deal.weather && (
        <div className="mt-1 text-xs text-slate-500">
          ☀️ {deal.weather.tempC}°C{deal.weather.isEstimate ? ' (평균)' : ''}
        </div>
      )}
    </Link>
  );
}
