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
          className="flex items-center justify-between rounded-xl border p-3">
          <span>{a.name}{a.starRating ? ` · ${a.starRating}성` : ''}</span>
          <span className="font-semibold">{formatKRW(a.salePrice)}~</span>
        </a>
      ))}
    </div>
  );
}
