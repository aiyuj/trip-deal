import type { SeasonTag } from '@/lib/mrt/types';

const styles: Record<SeasonTag['kind'], string> = {
  peak: 'bg-red-100 text-red-700',
  off: 'bg-blue-100 text-blue-700',
  rainy: 'bg-slate-200 text-slate-700',
  dry: 'bg-amber-100 text-amber-700',
  good: 'bg-green-100 text-green-700',
};

export function SeasonBadge({ tag }: { tag: SeasonTag }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs ${styles[tag.kind]}`}>{tag.label}</span>;
}
