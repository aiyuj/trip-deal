export function formatKRW(won: number): string {
  return `${Math.floor(won / 10000)}만원`;
}

export function formatDateRange(dep: string, ret: string | null): string {
  const md = (s: string) => { const [, m, d] = s.split('-'); return `${Number(m)}/${Number(d)}`; };
  return ret ? `${md(dep)}~${md(ret)}` : md(dep);
}

// 가격 확인 시각(ISO) → "12/31 15:00 확인" (KST)
export function formatCheckedAt(iso: string | null): string | null {
  if (!iso) return null;
  const k = new Date(new Date(iso).getTime() + 9 * 3600 * 1000);
  if (Number.isNaN(k.getTime())) return null;
  const hh = String(k.getUTCHours()).padStart(2, '0');
  const mm = String(k.getUTCMinutes()).padStart(2, '0');
  return `${k.getUTCMonth() + 1}/${k.getUTCDate()} ${hh}:${mm} 확인`;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const mdw = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return `${m}/${d}(${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`;
};

// "2/2(화) – 2/6(토)": 주말 끼는지 바로 보이게 요일까지
export function formatTripDates(dep: string, ret: string | null): string {
  return ret ? `${mdw(dep)} – ${mdw(ret)}` : mdw(dep);
}

// 목록 최저가와의 차이. 최저가 자신이면 빈 문자열.
export function formatPriceGap(price: number, cheapest: number): string {
  const gap = price - cheapest;
  if (gap <= 0) return '';
  const man = Math.round(gap / 1000) / 10;
  return `최저보다 +${Number.isInteger(man) ? man : man.toFixed(1)}만`;
}

// 정확한 운임 "219,400원" — 목록 차이(+1.2만)와 숫자가 맞아떨어지게
export function formatWon(won: number): string {
  return `${Math.round(won).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}원`;
}
