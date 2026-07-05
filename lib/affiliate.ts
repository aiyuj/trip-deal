import { getFlightLandingUrl } from '@/lib/mrt/flights';
import { createMylink } from '@/lib/mrt/mylink';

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

// 항공: 랜딩 URL 생성 → 단축 마이링크. 실패 시 일반 MRT 항공 홈으로 폴백.
export async function buildFlightLink(to: string, dep: string, ret: string): Promise<string> {
  try {
    const landing = await getFlightLandingUrl({ depAirportCd: 'ICN', arrAirportCd: to, tripTypeCd: 'RT', depDate: dep, arrDate: ret });
    return await createMylink(landing);
  } catch {
    const id = mylinkId();
    return 'https://www.myrealtrip.com/air' + (id ? `?mylink_id=${id}` : '');
  }
}
