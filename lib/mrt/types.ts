export interface FlightDeal {
  from: string; // 출발 IATA (예: ICN)
  to: string; // 도착 IATA
  departureDate: string; // yyyy-MM-dd
  returnDate: string | null;
  price: number; // 왕복 최저가(원)
  averagePrice: number | null;
  airline: string | null; // 항공사 코드
  transfer: number | null; // 경유 횟수 (0 직항)
  period: number | null;
}

export type SeasonKind = 'peak' | 'off' | 'rainy' | 'dry' | 'good';
export interface SeasonTag {
  label: string;
  kind: SeasonKind;
}

export interface EnrichedDeal extends FlightDeal {
  destinationName: string; // 한글 도시명 (없으면 IATA)
  countryName: string | null;
  emoji: string | null;
  seasonTags: SeasonTag[];
  weather: { tempC: number; isEstimate: boolean } | null;
}

export interface Accommodation {
  itemId: number;
  name: string;
  salePrice: number;
  originalPrice: number;
  starRating: number | null;
  reviewScore: string | null;
  reviewCount: number | null;
  imageUrl: string | null;
  productUrl: string;
}

export interface TnaItem {
  itemId: number;
  name: string;
}
