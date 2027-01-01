'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

// 상세 페이지의 "← 목록으로". 일본 목록(/japan)에서 들어오면 거기로 돌아간다.
// 클라이언트에서 읽어서 상세 페이지 자체는 정적(ISR)으로 유지한다.
const LISTS: Record<string, string> = { japan: '/japan' };

export function BackLink() {
  const from = useSearchParams().get('from') ?? '';
  return (
    <Link href={LISTS[from] ?? '/'} className="inline-block py-1 text-[14px] font-medium text-mute">← 목록으로</Link>
  );
}
