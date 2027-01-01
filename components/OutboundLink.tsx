'use client';

export function OutboundLink({ href, label, eventName }: { href: string; label: string; eventName: string }) {
  const onClick = () => {
    // Vercel Analytics / GA custom event (Task 10에서 스크립트 주입). window.va가 없으면 무시.
    (window as unknown as { va?: (e: string, n: string, p?: object) => void }).va?.('event', eventName, { href });
  };
  return (
    <a href={href} target="_blank" rel="nofollow sponsored noopener" onClick={onClick}
      className="flex h-[52px] items-center justify-center rounded-2xl bg-ai text-[16px] font-bold text-white transition active:scale-[0.99] active:bg-ink">
      {label}
    </a>
  );
}
