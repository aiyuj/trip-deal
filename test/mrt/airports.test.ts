import { describe, it, expect, vi } from 'vitest';
import * as client from '@/lib/mrt/client';
import { getAirportDirectory } from '@/lib/mrt/airports';

describe('getAirportDirectory', () => {
  it('maps airport list response to code -> name lookup', async () => {
    vi.spyOn(client, 'mrtPost').mockResolvedValue({
      airports: [
        { airport: { code: 'HIJ', koName: '히로시마', enName: 'Hiroshima' }, country: { koName: '일본' } },
        { airport: { code: 'ICN', koName: '인천', enName: 'Incheon' }, country: { koName: '대한민국' } },
      ],
      page: 0, size: 10000,
    } as never);
    const dir = await getAirportDirectory();
    expect(dir.HIJ).toEqual({ koName: '히로시마', countryName: '일본' });
    expect(dir.ICN).toEqual({ koName: '인천', countryName: '대한민국' });
  });

  it('skips entries with no koName', async () => {
    vi.spyOn(client, 'mrtPost').mockResolvedValue({
      airports: [{ airport: { code: 'XXX' } }],
      page: 0, size: 10000,
    } as never);
    const dir = await getAirportDirectory();
    expect(dir.XXX).toBeUndefined();
  });
});
