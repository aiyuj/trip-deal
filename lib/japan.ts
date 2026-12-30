import type { FlightDeal } from '@/lib/mrt/types';
import { filterAndSortDeals } from '@/lib/deals';

// 일본 공항 코드 — 2026-12 스냅샷 공항 사전에서 국가가 "일본"인 코드 전부.
// 여기 없는 코드도 공항 사전(country=일본)으로 잡히지만, 사전 조회가 실패해도 주요 공항은 빠지지 않게 고정해 둔다.
// TYO/OSA(시티코드)는 들어 있어도 filterAndSortDeals 가 중복으로 제외한다.
export const JAPAN_AIRPORT_CODES = new Set([
  'NRT', 'HND', 'TYO', 'KIX', 'OSA', 'FUK', 'CTS', 'OKA', 'NGO',
  'KOJ', 'KMJ', 'KKJ', 'KIJ', 'TAK', 'TKS', 'MYJ', 'KMI', 'MMY',
  'SDJ', 'OIT', 'OKJ', 'YGJ', 'ISG', 'HKD', 'HIJ',
]);

type AirportDirectory = Record<string, { koName: string; countryName: string | null }>;

export function isJapanCode(code: string, directory?: AirportDirectory): boolean {
  return JAPAN_AIRPORT_CODES.has(code) || directory?.[code]?.countryName === '일본';
}

export function selectJapanDeals(
  deals: FlightDeal[],
  opts: { maxPrice?: number; directory?: AirportDirectory } = {},
): FlightDeal[] {
  return filterAndSortDeals(deals.filter(d => isJapanCode(d.to, opts.directory)), opts.maxPrice);
}
