import type { SeasonTag } from '@/lib/mrt/types';

export const seasons: Record<string, SeasonTag[]> = {
  BKK: [{ label: '건기 추천', kind: 'dry' }],
  DAD: [{ label: '우기 주의(9~12월)', kind: 'rainy' }],
  CTS: [{ label: '여름 성수기', kind: 'peak' }],
  NRT: [{ label: '봄·가을 추천', kind: 'good' }],
  KIX: [{ label: '봄·가을 추천', kind: 'good' }],
  DPS: [{ label: '건기 추천(4~10월)', kind: 'dry' }],
};
