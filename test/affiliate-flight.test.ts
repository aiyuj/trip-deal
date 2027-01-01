import { describe, it, expect, vi, beforeEach } from 'vitest';

const issued = vi.hoisted(() => ({ links: {} as Record<string, string> }));
vi.mock('@/lib/mrt/links-store', () => ({ loadIssuedLinks: async () => ({ generatedAt: 'x', links: issued.links }) }));
vi.mock('@/lib/mrt/flights', () => ({ ORIGIN: 'ICN', getFlightLandingUrl: vi.fn(async () => { throw new Error('no landing in snapshot'); }) }));
const createMylink = vi.hoisted(() => vi.fn());
vi.mock('@/lib/mrt/mylink', () => ({ createMylink }));

import { buildFlightLink } from '@/lib/affiliate';
import { linkKey, routeFallbackUrl } from '@/lib/mrt/links';
import { landingUrl } from '@/lib/mrt/mcp';

beforeEach(() => {
  process.env.MRT_MYLINK_ID = '1234567';
  issued.links = {};
  createMylink.mockReset();
});

describe('buildFlightLink', () => {
  it('returns the Mac-issued short link for the shown route and dates', async () => {
    issued.links = { [linkKey('FUK', '2027-02-02', '2027-02-06')]: 'https://myrealt.rip/fuk' };
    expect(await buildFlightLink('FUK', '2027-02-02', '2027-02-06')).toBe('https://myrealt.rip/fuk');
  });

  it('uses a short link kept in the price snapshot when the links file lacks one', async () => {
    createMylink.mockImplementation(async (u: string) => {
      if (u === landingUrl('FUK', '2027-02-02', '2027-02-06')) return 'https://myrealt.rip/snap';
      throw new Error('none');
    });
    expect(await buildFlightLink('FUK', '2027-02-02', '2027-02-06')).toBe('https://myrealt.rip/snap');
  });

  it('falls back to a route/date specific affiliate URL instead of the generic air home', async () => {
    createMylink.mockRejectedValue(new Error('none'));
    const href = await buildFlightLink('FUK', '2027-02-02', '2027-02-06');
    expect(href).toBe(routeFallbackUrl('FUK', '2027-02-02', '2027-02-06', '1234567'));
  });
});
