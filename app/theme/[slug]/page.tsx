import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { themes } from '@/data/themes';
import { getBulkLowest, ORIGIN } from '@/lib/mrt/flights';
import { filterAndSortDeals, enrichDeal, dedupeByDestinationName } from '@/lib/deals';
import { DestinationCard } from '@/components/DestinationCard';

export const revalidate = 21600;
export function generateStaticParams() { return Object.keys(themes).map(slug => ({ slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const t = themes[(await params).slug];
  return t ? { title: t.title, description: t.description } : {};
}

export default async function ThemePage({ params }: { params: Promise<{ slug: string }> }) {
  const theme = themes[(await params).slug];
  if (!theme) notFound();
  let deals;
  try {
    const raw = await getBulkLowest(ORIGIN, theme.period);
    const enriched = await Promise.all(filterAndSortDeals(raw, theme.maxPrice).map(enrichDeal));
    deals = dedupeByDestinationName(enriched);
  } catch { deals = null; }
  return (
    <main className="mx-auto max-w-2xl p-4">
      <Link href="/" className="mb-3 inline-block text-sm text-slate-500 hover:text-slate-700">← 목록으로</Link>
      <h1 className="text-2xl font-bold">{theme.title}</h1>
      <p className="mt-2 text-slate-600">{theme.description}</p>
      {deals === null ? <p className="mt-8 text-slate-500">가격을 불러오지 못했어요.</p> :
        <div className="mt-4 grid gap-3">{deals.slice(0, 30).map(d => <DestinationCard key={d.to} deal={d} />)}</div>}
    </main>
  );
}
