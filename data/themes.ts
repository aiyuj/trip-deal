export interface Theme { title: string; description: string; maxPrice?: number; period: number }

export const themes: Record<string, Theme> = {
  'under-200k': { title: '서울출발 20만원대 여행지', description: '인천공항에서 왕복 20만원대로 다녀올 수 있는 해외 여행지를 항공 최저가 순으로 모았어요.', maxPrice: 200000, period: 5 },
  'weekend-3n4d': { title: '3박4일 근거리 가성비 여행지', description: '짧게 다녀오기 좋은 3박4일 근거리 해외 여행지 최저가 모음.', period: 4 },
  'off-season-deal': { title: '비수기 가성비 해외 여행지', description: '비수기라 저렴한 해외 여행지를 왕복 최저가로 추천해요.', maxPrice: 300000, period: 5 },
};
