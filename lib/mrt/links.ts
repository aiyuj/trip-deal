// 상세 페이지 "항공권 보러가기" 버튼 링크 고르기.
// 가격은 공개 MCP(GitHub Actions)가 3시간마다 갱신하지만, 노선·날짜별 제휴 단축링크(myrealt.rip)는
// 파트너 API(/v1/mylink, 맥 IP만 허용)로만 만들 수 있다. 그래서 맥(scripts/mrt-links.ts)이 최신 스냅샷의
// 최저가 날짜들에 대해 링크를 발급해 data/mrt-links.json 에 커밋하고, 사이트는 그 파일을 저장소에서 받아 쓴다.
// 발급 링크가 없으면 같은 노선·날짜 검색 URL을 마이링크가 리다이렉트하는 것과 같은 브리지 형식으로 감싼다
// (2027-01-01 실측: myrealt.rip/… → www.myrealtrip.com/main/bridge/marketing?return_url=<검색URL>&t_scope=604800&utm_source=mktpartner&mylink_id=<링크ID>).
import { landingUrl } from './mcp';
import type { Snapshot } from './client';

export interface LinksFile {
  generatedAt: string | null;
  links: Record<string, string>; // linkKey → https://myrealt.rip/…
}

export interface LinkTarget { to: string; dep: string; ret: string }

export const linkKey = (to: string, dep: string, ret: string) => `${to}|${dep}|${ret}`;

export function routeFallbackUrl(to: string, dep: string, ret: string, mylinkId: string): string {
  const search = landingUrl(to, dep, ret);
  if (!mylinkId) return search;
  const ret2 = `${search}&t_scope=604800&utm_source=mktpartner&mylink_id=${encodeURIComponent(mylinkId)}`;
  return `https://www.myrealtrip.com/main/bridge/marketing?return_url=${encodeURIComponent(ret2)}`;
}

export function selectFlightLink(o: {
  to: string; dep: string; ret: string;
  issued: Record<string, string>; snapshotLink: string | null; mylinkId: string;
}): string {
  return o.issued[linkKey(o.to, o.dep, o.ret)] ?? o.snapshotLink ?? routeFallbackUrl(o.to, o.dep, o.ret, o.mylinkId);
}

const WINDOW = '/v1/products/flight/calendar/window';
const DETAIL_PERIOD = 5; // app/d/[iata] 는 5일 여행 기준

interface Row { departureDate: string; returnDate: string | null; totalPrice: number }

// 상세 페이지가 보여 주는 최저가 날짜(1순위) + 가격이 조금 바뀌면 최저가가 될 차순위 날짜들.
// 모든 노선의 1순위가 먼저 오도록 순위별로 섞는다(발급이 중간에 끊겨도 보이는 날짜부터 채워지게).
export function pickLinkTargets(snap: Snapshot, opts: { perRoute: number }): LinkTarget[] {
  const perRoute: LinkTarget[][] = [];
  for (const [k, v] of Object.entries(snap.entries)) {
    const [path, body] = k.split('|');
    if (path !== WINDOW || !Array.isArray(v)) continue;
    let b: { arrCityCd?: string; period?: number };
    try { b = JSON.parse(body); } catch { continue; }
    if (b.period !== DETAIL_PERIOD || !b.arrCityCd) continue;
    const to = b.arrCityCd;
    // 사이트와 같은 규칙: reduce((a, b) => a.price < b.price ? a : b) → 같은 값이면 앞 날짜
    const rows = (v as Row[]).filter(r => r.returnDate && typeof r.totalPrice === 'number')
      .map((r, i) => ({ r, i }))
      .sort((a, b) => a.r.totalPrice - b.r.totalPrice || a.i - b.i)
      .slice(0, opts.perRoute)
      .map(({ r }) => ({ to, dep: r.departureDate, ret: r.returnDate as string }));
    if (rows.length) perRoute.push(rows);
  }
  const out: LinkTarget[] = [];
  for (let rank = 0; rank < opts.perRoute; rank++) for (const rows of perRoute) if (rows[rank]) out.push(rows[rank]);
  return out;
}

export function pruneLinks(links: Record<string, string>, today: string): Record<string, string> {
  return Object.fromEntries(Object.entries(links).filter(([k]) => (k.split('|')[1] ?? '') >= today));
}

export function pickNewerLinks(bundled: LinksFile, live: unknown): LinksFile | null {
  const s = live as Partial<LinksFile> | null;
  if (!s || typeof s !== 'object' || typeof s.generatedAt !== 'string' || !s.links || typeof s.links !== 'object') return null;
  if (bundled.generatedAt && s.generatedAt <= bundled.generatedAt) return null;
  return s as LinksFile;
}
