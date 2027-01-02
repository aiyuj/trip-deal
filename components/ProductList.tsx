import type { Accommodation } from '@/lib/mrt/types';
import { formatKRW } from '@/lib/format';
import { TrackedAnchor } from '@/components/OutboundLink';

export function ProductList({ accommodations, linkFor, dest }: {
  accommodations: Accommodation[];
  linkFor: (itemId: number) => string;
  dest?: string;
}) {
  if (accommodations.length === 0) return null;
  return (
    <div className="grid gap-2">
      {accommodations.map(a => (
        <TrackedAnchor key={a.itemId} href={linkFor(a.itemId)} eventName="mrt_click"
          params={{ target: 'stay', dest, item_id: a.itemId }}
          className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-card p-3 ring-1 ring-line">
          <span className="min-w-0 text-[14px]">{a.name}{a.starRating ? ` · ${a.starRating}성` : ''}</span>
          <span className="num shrink-0 font-bold text-ai">{formatKRW(a.salePrice)}~</span>
        </TrackedAnchor>
      ))}
    </div>
  );
}
