import { mrtPost } from './client';
import type { TnaItem } from './types';

interface RawTna { itemId: number; itemName: string }
interface TnaResponse { items: RawTna[] }

export async function searchTna(city: string, page = 1, perPage = 6): Promise<TnaItem[]> {
  const data = await mrtPost<TnaResponse>('/v1/products/tna/search',
    { city, category: 'ticket_v2', page, perPage }, 43200);
  return data.items.map(r => ({ itemId: r.itemId, name: r.itemName }));
}
