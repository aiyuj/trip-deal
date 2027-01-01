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
