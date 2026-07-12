import Link from 'next/link';
import type { EnrichedDeal } from '@/lib/mrt/types';
import { formatKRW, formatDateRange } from '@/lib/format';
import { SeasonBadge } from './SeasonBadge';

export function DestinationCard({ deal }: { deal: EnrichedDeal }) {
  return (
    <Link href={`/d/${deal.to}`} className="block rounded-2xl border p-4 hover:shadow-md transition">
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
