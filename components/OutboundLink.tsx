'use client';
import type { ReactNode } from 'react';
import { trackClick } from '@/lib/analytics';

type Params = Record<string, string | number | boolean | undefined>;

// 제휴 외부 링크. 토스 앱인토스 Analytics.click + Vercel Analytics 이중 기록 (lib/analytics.ts, try/catch 가드).
export function OutboundLink({ href, label, eventName, params }: { href: string; label: string; eventName: string; params?: Params }) {
  return (
    <a href={href} target="_blank" rel="nofollow sponsored noopener" onClick={() => trackClick(eventName, params)}
      className="flex h-[52px] items-center justify-center rounded-2xl bg-ai text-[16px] font-bold text-white transition active:scale-[0.99] active:bg-ink">
      {label}
    </a>
  );
}

// 스타일을 호출부에서 정하는 일반 제휴 링크.
export function TrackedAnchor({ href, className, eventName, params, children }: {
  href: string; className?: string; eventName: string; params?: Params; children: ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="nofollow sponsored noopener" className={className}
      onClick={() => trackClick(eventName, params)}>
      {children}
    </a>
  );
}
