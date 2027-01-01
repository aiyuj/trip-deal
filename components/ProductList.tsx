import type { Accommodation } from '@/lib/mrt/types';
import { formatKRW } from '@/lib/format';

export function ProductList({ accommodations, linkFor }: {
  accommodations: Accommodation[];
  linkFor: (itemId: number) => string;
}) {
  if (accommodations.length === 0) return null;
  return (
    <div className="grid gap-2">
      {accommodations.map(a => (
        <a key={a.itemId} href={linkFor(a.itemId)} target="_blank" rel="nofollow sponsored noopener"
          className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-card p-3 ring-1 ring-line">
          <span className="min-w-0 text-[14px]">{a.name}{a.starRating ? ` · ${a.starRating}성` : ''}</span>
          <span className="num shrink-0 font-bold text-ai">{formatKRW(a.salePrice)}~</span>
        </a>
      ))}
    </div>
  );
}
