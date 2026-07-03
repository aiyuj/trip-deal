export function formatKRW(won: number): string {
  return `${Math.floor(won / 10000)}만원`;
}

export function formatDateRange(dep: string, ret: string | null): string {
  const md = (s: string) => { const [, m, d] = s.split('-'); return `${Number(m)}/${Number(d)}`; };
  return ret ? `${md(dep)}~${md(ret)}` : md(dep);
}
