import type { FlightDeal } from '@/lib/mrt/types';

export function PriceChart({ deals }: { deals: FlightDeal[] }) {
  if (deals.length === 0) return null;
  const w = 320, h = 100, gap = 2;
  const max = Math.max(...deals.map(d => d.price));
  const bw = (w - gap * (deals.length - 1)) / deals.length;
  const min = Math.min(...deals.map(d => d.price));
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="날짜별 최저가">
      {deals.map((d, i) => {
        const bh = Math.round((d.price / max) * (h - 10));
        return <rect key={d.departureDate} x={i * (bw + gap)} y={h - bh} width={bw} height={bh}
          className={d.price === min ? 'fill-green-500' : 'fill-slate-300'} />;
      })}
    </svg>
  );
}
