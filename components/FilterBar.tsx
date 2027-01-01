'use client';
import { useRouter, useSearchParams } from 'next/navigation';

const PRICES = [{ label: '전체', v: 0 }, { label: '20만 이하', v: 200000 }, { label: '30만 이하', v: 300000 }, { label: '50만 이하', v: 500000 }];
const PERIODS = [3, 4, 5, 6, 7];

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

  const seg = (on: boolean) =>
    `h-9 rounded-lg text-[14px] font-semibold transition ${on ? 'bg-ai text-white shadow-sm' : 'text-ink/70 active:bg-line'}`;

  return (
    <div className="grid gap-2.5 rounded-2xl bg-card p-3 ring-1 ring-line">
      {allowDateMode && (
        <div role="group" aria-label="찾는 방법" className="grid grid-cols-2 gap-1 rounded-xl bg-paper p-1">
          <button type="button" aria-pressed={mode === 'period'} className={seg(mode === 'period')} onClick={() => switchMode('period')}>기간으로 찾기</button>
          <button type="button" aria-pressed={mode === 'date'} className={seg(mode === 'date')} onClick={() => switchMode('date')}>날짜로 찾기</button>
        </div>
      )}
      {mode === 'period' ? (
        <>
          <div className="flex items-center gap-2">
            <span id="f-period" className="w-8 shrink-0 text-[13px] font-semibold text-mute">기간</span>
            <div role="group" aria-labelledby="f-period" className="grid flex-1 grid-cols-5 gap-1 rounded-xl bg-paper p-1">
              {PERIODS.map(n => (
                <button key={n} type="button" aria-pressed={period === String(n)} className={seg(period === String(n))}
                  onClick={() => update('period', String(n))}>{n}일</button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span id="f-price" className="w-8 shrink-0 text-[13px] font-semibold text-mute">예산</span>
            <div role="group" aria-labelledby="f-price" className="grid flex-1 grid-cols-4 gap-1 rounded-xl bg-paper p-1">
              {PRICES.map(p => (
                <button key={p.v} type="button" aria-pressed={maxPrice === String(p.v)} className={`${seg(maxPrice === String(p.v))} whitespace-nowrap !text-[12.5px] tracking-tight`}
                  onClick={() => update('maxPrice', String(p.v))}>{p.label}</button>
              ))}
            </div>
          </div>
        </>
      ) : (
        <label className="flex flex-wrap items-center gap-2 text-[14px]">
          <span className="font-semibold text-mute">날짜</span>
          <input
            type="date"
            className="h-9 rounded-lg bg-paper px-2"
            value={date}
            min={todayIso()}
            max={maxSelectableDateIso()}
            onChange={e => update('date', e.target.value)}
          />
          <span className="text-[12px] text-mute">오늘부터 6일 이내만 조회돼요</span>
        </label>
      )}
    </div>
  );
}
