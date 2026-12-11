import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mrtPost, MrtApiError, snapshotKey } from '@/lib/mrt/client';

beforeEach(() => {
  process.env.MRT_MODE = 'live';
  process.env.MRT_API_KEY = 'test-key';
  process.env.MRT_API_BASE = 'https://api.test';
});

function mockFetch(status: number, json: unknown) {
  return vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => json });
}

describe('mrtPost', () => {
  it('sends Bearer auth and returns data on success', async () => {
    const f = mockFetch(200, { data: [{ x: 1 }], result: { status: 200 } });
    vi.stubGlobal('fetch', f);
    const data = await mrtPost<{ x: number }[]>('/v1/x', { a: 1 }, 60);
    expect(data).toEqual([{ x: 1 }]);
    const [, init] = f.mock.calls[0];
    expect(init.headers.Authorization).toBe('Bearer test-key');
    expect(init.next).toEqual({ revalidate: 60 });
  });

  it('throws MrtApiError on HTTP error', async () => {
    vi.stubGlobal('fetch', mockFetch(429, {}));
    await expect(mrtPost('/v1/x', {}, 0)).rejects.toMatchObject({ status: 429 });
  });

  it('throws MrtApiError when envelope result.status indicates error on HTTP 200', async () => {
    vi.stubGlobal('fetch', mockFetch(200, { data: null, result: { status: 400, message: 'bad request' } }));
    await expect(mrtPost('/v1/x', {}, 0)).rejects.toMatchObject({ status: 400 });
  });

  it('throws when API key is missing', async () => {
    delete process.env.MRT_API_KEY;
    await expect(mrtPost('/v1/x', {}, 0)).rejects.toBeInstanceOf(MrtApiError);
  });
});

describe('snapshot mode (default)', () => {
  it('does not call fetch and throws when the snapshot has no entry', async () => {
    delete process.env.MRT_MODE;
    const f = mockFetch(200, { data: 1 });
    vi.stubGlobal('fetch', f);
    await expect(mrtPost('/v1/x', { a: 1 }, 0)).rejects.toMatchObject({ status: 503 });
    expect(f).not.toHaveBeenCalled();
  });

  it('builds the same key regardless of body key order and ignores calendar dates', () => {
    expect(snapshotKey('/v1/a', { b: 1, a: 2 })).toBe(snapshotKey('/v1/a', { a: 2, b: 1 }));
    expect(snapshotKey('/v1/products/flight/calendar', { depCityCd: 'ICN', arrCityCd: 'NRT', period: 5, startDate: '2026-01-01', endDate: '2026-01-02' }))
      .toBe(snapshotKey('/v1/products/flight/calendar', { depCityCd: 'ICN', arrCityCd: 'NRT', period: 5, startDate: '2026-02-01', endDate: '2026-02-02' }));
  });
});
