import { mrtPost } from './client';
import type { Accommodation } from './types';

interface RawAcc { itemId: number; itemName: string; salePrice: number; originalPrice: number;
  starRating: number | null; reviewScore: string | null; reviewCount: number | null;
  imageUrl: string | null; productUrl: string }
interface AccResponse { items: RawAcc[]; totalCount: number; page: number; size: number }

export async function searchAccommodation(regionId: number, checkIn: string, checkOut: string): Promise<Accommodation[]> {
  const data = await mrtPost<AccResponse>('/v1/products/accommodation/search',
    { regionId, checkIn, checkOut, adultCount: 2, size: 6 }, 43200);
  return data.items.map(r => ({
    itemId: r.itemId, name: r.itemName, salePrice: r.salePrice, originalPrice: r.originalPrice,
    starRating: r.starRating, reviewScore: r.reviewScore, reviewCount: r.reviewCount,
    imageUrl: r.imageUrl, productUrl: r.productUrl,
  }));
}
