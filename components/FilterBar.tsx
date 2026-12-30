'use client';
import { useRouter, useSearchParams } from 'next/navigation';

const PRICES = [{ label: '~20만', v: 200000 }, { label: '~30만', v: 300000 }, { label: '~50만', v: 500000 }, { label: '전체', v: 0 }];

// MRT 캘린더 API가 startDate/endDate를 무시하고 항상 "오늘부터 6일"만 반환하므로
// (2026-07-08 직접 확인됨), 날짜 선택 UI도 이 범위로 제한한다.
// KST(UTC+9) 기준 "오늘"을 써야 함 — UTC 그대로 쓰면 자정~오전 9시(KST) 사이엔
// UTC 날짜가 하루 전이라 범위 전체가 하루 밀린다.
function nowKst(): Date {
  return new Date(Date.now() + 9 * 60 * 60 * 1000);
}
function todayIso(): string {
  return nowKst().toISOString().slice(0, 10);
}
function maxSelectableDateIso(): string {
  const d = nowKst();
  d.setUTCDate(d.getUTCDate() + 5);
  return d.toISOString().slice(0, 10);
}

// basePath: 필터를 적용할 목록 페이지(홈 '/' 또는 '/japan'). allowDateMode=false 면 기간 검색만 보여준다
// (날짜 검색 데이터는 큐레이션 목적지만 기록돼 일본 목록엔 맞지 않음).
export function FilterBar({ basePath = '/', allowDateMode = true }: { basePath?: string; allowDateMode?: boolean } = {}) {
  const router = useRouter();
  const sp = useSearchParams();
  const mode = allowDateMode && sp.get('mode') === 'date' ? 'date' : 'period';
  const period = sp.get('period') ?? '5';
  const maxPrice = sp.get('maxPrice') ?? '0';
  const date = sp.get('date') ?? '';

  const update = (k: string, v: string) => {
    const next = new URLSearchParams(sp.toString());
    if (v === '0' && k === 'maxPrice') next.delete('maxPrice'); else next.set(k, v);
    router.push(`${basePath}?${next.toString()}`);
  };

  const switchMode = (nextMode: 'period' | 'date') => {
    const next = new URLSearchParams(sp.toString());
    next.set('mode', nextMode);
    router.push(`${basePath}?${next.toString()}`);
  };

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3 text-sm">
      <span className="font-medium">🛩 서울 출발</span>
      {allowDateMode && <div className="flex overflow-hidden rounded-lg border text-xs">
        <button
          type="button"
          className={`px-2 py-1 ${mode === 'period' ? 'bg-blue-600 text-white' : 'bg-white'}`}
          onClick={() => switchMode('period')}
        >
          기간으로 찾기
        </button>
        <button
          type="button"
          className={`px-2 py-1 ${mode === 'date' ? 'bg-blue-600 text-white' : 'bg-white'}`}
          onClick={() => switchMode('date')}
        >
          날짜로 찾기
        </button>
      </div>}
      {mode === 'period' ? (
        <>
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
        </>
      ) : (
        <label className="flex items-center gap-1">
          날짜
          <input
            type="date"
            className="ml-1 rounded border px-2 py-1"
            value={date}
            min={todayIso()}
            max={maxSelectableDateIso()}
            onChange={e => update('date', e.target.value)}
          />
          <span className="text-xs text-slate-400">(오늘부터 6일 이내만 조회돼요)</span>
        </label>
      )}
    </div>
  );
}
