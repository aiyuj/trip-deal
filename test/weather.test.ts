import { describe, it, expect, vi, afterEach } from 'vitest';
import { getWeather } from '@/lib/weather';

afterEach(() => vi.unstubAllGlobals());

function isoDaysFromToday(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

describe('getWeather', () => {
  it('uses the forecast API for a near-term date (within 16 days) and rounds the temp', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ daily: { temperature_2m_max: [28.4] } }) });
    vi.stubGlobal('fetch', f);
    const w = await getWeather(13.7563, 100.5018, isoDaysFromToday(3));
    expect(w).toEqual({ tempC: 28, isEstimate: false });
    expect(f.mock.calls[0][0]).toContain('api.open-meteo.com/v1/forecast');
  });

  it('uses the historical-average API for a far-future date (beyond 16 days)', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ daily: { temperature_2m_max: [30] } }) });
    vi.stubGlobal('fetch', f);
    const w = await getWeather(13.7563, 100.5018, isoDaysFromToday(60));
    expect(w).toEqual({ tempC: 30, isEstimate: true });
    expect(f.mock.calls[0][0]).toContain('archive-api.open-meteo.com');
  });

  it('returns null when every request fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    const w = await getWeather(0, 0, isoDaysFromToday(60));
    expect(w).toBeNull();
  });
});
