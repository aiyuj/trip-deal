import type { FlightDeal } from '@/lib/mrt/types';

// 막대 하나 = 하루(데이터가 적을 때) 또는 한 주의 최저가(180일처럼 많을 때).
// 320px 폭에 180개를 그리면 막대가 2px라 읽을 수 없어 주 단위로 묶는다.
const GROUP_THRESHOLD = 40;

export type ChartBar = { label: string; from: string; to: string; price: number };

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const md = (s: string) => { const [, m, d] = s.split('-'); return `${Number(m)}/${Number(d)}`; };

export function buildBars(deals: FlightDeal[]): ChartBar[] {
  const sorted = [...deals].sort((a, b) => a.departureDate.localeCompare(b.departureDate));
  if (sorted.length <= GROUP_THRESHOLD) {
    return sorted.map(d => ({ label: md(d.departureDate), from: d.departureDate, to: d.departureDate, price: d.price }));
  }
  const bars: ChartBar[] = [];
  let start = sorted[0].departureDate;
  let end = addDays(start, 6);
  let cur: FlightDeal[] = [];
  const flush = () => {
    if (cur.length === 0) return;
    const best = cur.reduce((a, b) => (a.price < b.price ? a : b));
    bars.push({ label: md(start), from: start, to: cur[cur.length - 1].departureDate, price: best.price });
  };
  for (const d of sorted) {
    while (d.departureDate > end) { flush(); cur = []; start = addDays(end, 1); end = addDays(start, 6); }
    cur.push(d);
  }
  flush();
  return bars;
}

// 눈금 상한을 "만원" 단위로 깔끔하게 올림
function niceTop(max: number): number {
  const unit = max > 1_000_000 ? 200_000 : max > 300_000 ? 100_000 : 50_000;
  return Math.ceil(max / unit) * unit;
}

// highlightDate: 페이지가 '가장 싼 날'로 보여 주는 출발일. 같은 최저가가 여러 날이면 그 날 막대를 강조해 숫자와 그림이 맞게 한다.
export function PriceChart({ deals, highlightDate }: { deals: FlightDeal[]; highlightDate?: string }) {
  if (deals.length === 0) return null;
  const bars = buildBars(deals);
  const grouped = bars.length < deals.length;

  const W = 360, H = 190;
  const padL = 44, padR = 8, padT = 10, padB = 28;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const gap = bars.length > 20 ? 2 : 4;
  const bw = (plotW - gap * (bars.length - 1)) / bars.length;

  const prices = bars.map(b => b.price);
  const min = Math.min(...prices);
  const top = niceTop(Math.max(...prices));
  const y = (p: number) => padT + plotH - (p / top) * plotH;
  const ticks = [0, top / 2, top];

  // x축 라벨: 겹치지 않게 최대 6개만
  const step = Math.max(1, Math.ceil(bars.length / 6));
  const hiIdx = highlightDate ? bars.findIndex(b => b.from <= highlightDate && highlightDate <= b.to && b.price === min) : -1;
  const minIdx = hiIdx >= 0 ? hiIdx : prices.indexOf(min);
  const minBar = bars[minIdx];

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-mute" role="img"
        aria-label={`날짜별 왕복 최저가 그래프. 가장 쌀 때 ${minBar.label}, ${Math.floor(min / 10000)}만원`}>
        {/* 가로 눈금선 + 금액 */}
        {ticks.map(t => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth={1} strokeDasharray={t === 0 ? undefined : '3 3'} />
            <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="currentColor">{Math.round(t / 10000)}만</text>
          </g>
        ))}
        {/* 막대 */}
        {bars.map((b, i) => {
          const x = padL + i * (bw + gap);
          const isMin = i === minIdx;
          return (
            <rect key={b.from} x={x} y={y(b.price)} width={bw} height={Math.max(2, padT + plotH - y(b.price))} rx={bars.length > 30 ? 1 : 2}
              className={isMin ? 'fill-kin' : 'fill-ai'}>
              <title>{grouped ? `${md(b.from)}~${md(b.to)} 주 최저 ${Math.floor(b.price / 10000)}만원` : `${b.label} ${Math.floor(b.price / 10000)}만원`}</title>
            </rect>
          );
        })}
        {/* 최저가 라벨 */}
        <text x={Math.min(Math.max(padL + minIdx * (bw + gap) + bw / 2, padL + 24), W - padR - 24)} y={y(min) - 6}
          textAnchor="middle" fontSize={11} fontWeight={700} paintOrder="stroke" strokeWidth={4} strokeLinejoin="round"
          className="fill-kin-deep stroke-white">
          {Math.floor(min / 10000)}만원
        </text>
        {/* x축 날짜 */}
        {/* 마지막 라벨과 너무 가까운 눈금 라벨은 건너뛴다(겹침 방지) */}
        {bars.map((b, i) => ((i % step === 0 && bars.length - 1 - i > step / 2) || i === bars.length - 1) && (
          <text key={`l-${b.from}`} x={padL + i * (bw + gap) + bw / 2} y={H - padB + 16} textAnchor="middle" fontSize={11} fill="currentColor">{b.label}</text>
        ))}
      </svg>
      <figcaption className="mt-2 text-[12px] leading-relaxed text-mute">
        {grouped ? '막대 하나는 한 주의 최저가예요. ' : ''}노란 막대가 가장 쌀 때({minBar.label}{grouped ? ' 주' : ''}, {Math.floor(min / 10000)}만원)예요.
      </figcaption>
    </figure>
  );
}
