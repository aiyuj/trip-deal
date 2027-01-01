// data/mrt-links.json(맥이 파트너 API로 발급한 노선·날짜별 제휴 단축링크) 읽기.
// 스냅샷(client.ts)과 같은 방식: 배포본은 저장소 main 의 최신 파일을 받아 쓰고, 실패·번들보다 오래됨이면 번들.
// MRT_LINKS_URL='' 이면 끈다. 테스트(vitest)에서는 번들만.
import bundledFile from '@/data/mrt-links.json';
import { pickNewerLinks, type LinksFile } from './links';

export const LIVE_LINKS_URL = 'https://raw.githubusercontent.com/aiyuj/trip-deal/main/data/mrt-links.json';
const TTL_MS = 10 * 60 * 1000;
let cache: { at: number; file: LinksFile } | null = null;
let inflight: Promise<LinksFile> | null = null;

async function fetchLive(bundled: LinksFile): Promise<LinksFile> {
  const url = process.env.MRT_LINKS_URL ?? LIVE_LINKS_URL;
  if (!url || process.env.VITEST) return bundled;
  try {
    const res = await fetch(url, { next: { revalidate: 600 }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return bundled;
    return pickNewerLinks(bundled, await res.json()) ?? bundled;
  } catch {
    return bundled;
  }
}

export async function loadIssuedLinks(): Promise<LinksFile> {
  const bundled = bundledFile as LinksFile;
  if (cache && Date.now() - cache.at < TTL_MS) return cache.file;
  inflight ??= fetchLive(bundled).then(file => { cache = { at: Date.now(), file }; return file; }).finally(() => { inflight = null; });
  return inflight;
}
