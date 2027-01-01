import { getFlightLandingUrl, ORIGIN } from '@/lib/mrt/flights';
import { createMylink } from '@/lib/mrt/mylink';
import { landingUrl } from '@/lib/mrt/mcp';
import { linkKey, selectFlightLink } from '@/lib/mrt/links';
import { loadIssuedLinks } from '@/lib/mrt/links-store';

// process.env는 요청/테스트 시점에 읽는다 (모듈 로드 시점에 상수로 캡처하면
// 테스트의 beforeEach에서 설정한 값을 반영하지 못한다).
function mylinkId(): string {
  return process.env.MRT_MYLINK_ID ?? '';
}

export function buildProductLink(itemId: number, clickId?: string): string {
  const u = new URL(`https://www.myrealtrip.com/offers/${itemId}`);
  const id = mylinkId();
  if (id) u.searchParams.set('mylink_id', id);
  if (clickId) u.searchParams.set('utm_content', clickId);
  u.searchParams.set('open_in_app', 'true');
  return u.toString();
}

// 실패/딜 없음 시 폴백: 일반 MRT 항공 홈에 mylink_id만 붙여서 어트리뷰션을 보존한다.
export function flightHomeFallbackUrl(): string {
  const id = mylinkId();
  return 'https://www.myrealtrip.com/air' + (id ? `?mylink_id=${id}` : '');
}

// 항공: 맥이 발급해 둔 노선·날짜별 마이링크(data/mrt-links.json) → 가격 스냅샷 안의 마이링크(파트너 API 기록분)
// → 같은 노선·날짜 검색 URL + 우리 mylink_id(lib/mrt/links.ts routeFallbackUrl). 일반 항공 홈으로는 보내지 않는다.
export async function buildFlightLink(to: string, dep: string, ret: string): Promise<string> {
  let issued: Record<string, string> = {};
  try { issued = (await loadIssuedLinks()).links; } catch { issued = {}; }
  if (issued[linkKey(to, dep, ret)]) return issued[linkKey(to, dep, ret)];
  let snapshotLink: string | null = null;
  try {
    const landing = await getFlightLandingUrl({ depAirportCd: ORIGIN, arrAirportCd: to, tripTypeCd: 'RT', depDate: dep, arrDate: ret })
      .catch(() => landingUrl(to, dep, ret));
    snapshotLink = await createMylink(landing);
  } catch {
    snapshotLink = null;
  }
  return selectFlightLink({ to, dep, ret, issued, snapshotLink, mylinkId: mylinkId() });
}
