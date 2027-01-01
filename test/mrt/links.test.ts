import { describe, it, expect } from 'vitest';
import { linkKey, routeFallbackUrl, selectFlightLink, pickLinkTargets, pruneLinks, pickNewerLinks, type LinksFile } from '@/lib/mrt/links';
import { landingUrl } from '@/lib/mrt/mcp';
import { snapshotKey, type Snapshot } from '@/lib/mrt/client';

const WINDOW = '/v1/products/flight/calendar/window';
const row = (to: string, dep: string, ret: string | null, price: number) => ({
  fromCity: 'ICN', toCity: to, period: 5, departureDate: dep, returnDate: ret, totalPrice: price, airline: 'ZE', transfer: null, averagePrice: null,
});

describe('routeFallbackUrl', () => {
  it('wraps the route/date search in the same marketing bridge a partner mylink redirects to, with our mylink_id', () => {
    const u = new URL(routeFallbackUrl('NRT', '2027-02-20', '2027-02-24', '999'));
    expect(u.origin + u.pathname).toBe('https://www.myrealtrip.com/main/bridge/marketing');
    const ret = new URL(u.searchParams.get('return_url')!);
    expect(ret.origin + ret.pathname).toBe('https://air-web.myrealtrip.com/results');
    expect(ret.searchParams.get('trip')).toBe('A.ICN.A.NRT.2027-02-20/A.NRT.A.ICN.2027-02-24');
    expect(ret.searchParams.get('tripType')).toBe('ROUND_TRIP');
    expect(ret.searchParams.get('mylink_id')).toBe('999');
    expect(ret.searchParams.get('utm_source')).toBe('mktpartner');
  });

  it('is the plain route search when no mylink id is configured', () => {
    expect(routeFallbackUrl('NRT', '2027-02-20', '2027-02-24', '')).toBe(landingUrl('NRT', '2027-02-20', '2027-02-24'));
  });
});

describe('selectFlightLink', () => {
  const issued = { [linkKey('NRT', '2027-02-20', '2027-02-24')]: 'https://myrealt.rip/issued' };

  it('prefers the partner-issued short link for that exact route and dates', () => {
    expect(selectFlightLink({ to: 'NRT', dep: '2027-02-20', ret: '2027-02-24', issued, snapshotLink: 'https://myrealt.rip/snap', mylinkId: '9' }))
      .toBe('https://myrealt.rip/issued');
  });

  it('uses a short link from the price snapshot when the links file has none', () => {
    expect(selectFlightLink({ to: 'NRT', dep: '2027-03-01', ret: '2027-03-05', issued, snapshotLink: 'https://myrealt.rip/snap', mylinkId: '9' }))
      .toBe('https://myrealt.rip/snap');
  });

  it('falls back to the route/date specific URL, never the generic air home', () => {
    const href = selectFlightLink({ to: 'FUK', dep: '2027-03-01', ret: '2027-03-05', issued, snapshotLink: null, mylinkId: '9' });
    expect(href).toBe(routeFallbackUrl('FUK', '2027-03-01', '2027-03-05', '9'));
    expect(href).not.toMatch(/myrealtrip\.com\/air(\?|$)/);
  });

  it('ignores a different date of the same route', () => {
    expect(selectFlightLink({ to: 'NRT', dep: '2027-02-21', ret: '2027-02-25', issued, snapshotLink: null, mylinkId: '9' }))
      .toBe(routeFallbackUrl('NRT', '2027-02-21', '2027-02-25', '9'));
  });
});

describe('pickLinkTargets', () => {
  const snap: Snapshot = {
    generatedAt: '2027-01-01T00:00:00Z',
    entries: {
      [snapshotKey(WINDOW, { depCityCd: 'ICN', arrCityCd: 'NRT', period: 5 })]: [
        row('NRT', '2027-02-01', '2027-02-05', 300000), row('NRT', '2027-02-02', '2027-02-06', 250000),
        row('NRT', '2027-02-03', '2027-02-07', 260000), row('NRT', '2027-02-04', null, 100000),
      ],
      [snapshotKey(WINDOW, { depCityCd: 'ICN', arrCityCd: 'FUK', period: 5 })]: [row('FUK', '2027-01-10', '2027-01-14', 200000)],
      [snapshotKey(WINDOW, { depCityCd: 'ICN', arrCityCd: 'OKA', period: 3 })]: [row('OKA', '2027-01-10', '2027-01-13', 1)],
      'other|{}': { x: 1 },
    },
  };

  it('takes the cheapest round-trip dates per detail route (period 5 only), by rank across routes', () => {
    const t = pickLinkTargets(snap, { perRoute: 2 });
    expect(t).toEqual([
      { to: 'NRT', dep: '2027-02-02', ret: '2027-02-06' },
      { to: 'FUK', dep: '2027-01-10', ret: '2027-01-14' },
      { to: 'NRT', dep: '2027-02-03', ret: '2027-02-07' },
    ]);
  });

  it('puts every route\'s shown (cheapest) date before any runner-up date', () => {
    const t = pickLinkTargets(snap, { perRoute: 3 });
    expect(t.slice(0, 2).map(x => x.to).sort()).toEqual(['FUK', 'NRT']);
    expect(t[0]).toEqual({ to: 'NRT', dep: '2027-02-02', ret: '2027-02-06' });
  });
});

describe('pruneLinks / pickNewerLinks', () => {
  it('drops links whose departure date has passed', () => {
    const links = { [linkKey('NRT', '2026-12-31', '2027-01-04')]: 'a', [linkKey('NRT', '2027-01-01', '2027-01-05')]: 'b' };
    expect(pruneLinks(links, '2027-01-01')).toEqual({ [linkKey('NRT', '2027-01-01', '2027-01-05')]: 'b' });
  });

  it('uses the repository copy only when it is newer and well-formed', () => {
    const bundled: LinksFile = { generatedAt: '2027-01-01T00:00:00Z', links: {} };
    expect(pickNewerLinks(bundled, { generatedAt: '2027-01-02T00:00:00Z', links: { k: 'v' } })).toEqual({ generatedAt: '2027-01-02T00:00:00Z', links: { k: 'v' } });
    expect(pickNewerLinks(bundled, { generatedAt: '2026-12-31T00:00:00Z', links: {} })).toBeNull();
    expect(pickNewerLinks(bundled, { nope: 1 })).toBeNull();
    expect(pickNewerLinks(bundled, null)).toBeNull();
  });
});
