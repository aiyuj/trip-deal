'use client';
import { useRouter, useSearchParams } from 'next/navigation';

const PRICES = [{ label: '~20만', v: 200000 }, { label: '~30만', v: 300000 }, { label: '~50만', v: 500000 }, { label: '전체', v: 0 }];

export function FilterBar() {
  const router = useRouter();
  const sp = useSearchParams();
  const period = sp.get('period') ?? '5';
  const maxPrice = sp.get('maxPrice') ?? '0';
  const update = (k: string, v: string) => {
    const next = new URLSearchParams(sp.toString());
    if (v === '0' && k === 'maxPrice') next.delete('maxPrice'); else next.set(k, v);
    router.push(`/?${next.toString()}`);
  };
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3 text-sm">
      <span className="font-medium">🛩 서울 출발</span>
      <label>기간
        <select className="ml-1 rounded border px-2 py-1" value={period} onChange={e => update('period', e.target.value)}>
          {[3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n}일</option>)}
        </select>
      </label>
      <label>예산
        <select className="ml-1 rounded border px-2 py-1" value={maxPrice} onChange={e => update('maxPrice', e.target.value)}>
          {PRICES.map(p => <option key={p.v} value={p.v}>{p.label}</option>)}
        </select>
      </label>
    </div>
  );
}
