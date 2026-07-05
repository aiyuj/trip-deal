import { describe, it, expect, vi } from 'vitest';
import * as client from '@/lib/mrt/client';
import { searchAccommodation } from '@/lib/mrt/accommodation';

describe('searchAccommodation', () => {
  it('maps items to Accommodation', async () => {
    vi.spyOn(client, 'mrtPost').mockResolvedValue({
      items: [{ itemId: 1484076, itemName: '롯데호텔 월드', salePrice: 346690, originalPrice: 398000,
        starRating: 5, reviewScore: '4.7', reviewCount: 1783, imageUrl: 'https://x/a.png',
        productUrl: 'https://accommodation.myrealtrip.com/union/products/1484076', deepLink: 'mrt://x' }],
      totalCount: 1, page: 0, size: 20,
    } as never);
    const items = await searchAccommodation(178308, '2026-09-06', '2026-09-10');
    expect(items[0]).toMatchObject({ itemId: 1484076, name: '롯데호텔 월드', salePrice: 346690, productUrl: expect.stringContaining('myrealtrip.com') });
  });
});
