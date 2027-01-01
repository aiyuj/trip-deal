import type { SeasonTag } from '@/lib/mrt/types';

const styles: Record<SeasonTag['kind'], string> = {
  peak: 'bg-red-50 text-red-700',
  off: 'bg-ai-soft text-ai',
  rainy: 'bg-slate-100 text-slate-600',
  dry: 'bg-amber-50 text-amber-800',
  good: 'bg-emerald-50 text-emerald-700',
};

export function SeasonBadge({ tag }: { tag: SeasonTag }) {
  return <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${styles[tag.kind]}`}>{tag.label}</span>;
}
