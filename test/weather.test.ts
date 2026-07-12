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

  it('averages over whatever years succeed when some historical requests fail', async () => {
    let call = 0;
    const f = vi.fn().mockImplementation(async () => {
      call += 1;
      // 5년치 중 2번째, 4번째 호출만 실패시킴 — 나머지 3개(20, 30, 25)의 평균만 나와야 함
      if (call === 2 || call === 4) return { ok: false };
      const tempsByCall: Record<number, number> = { 1: 20, 3: 30, 5: 25 };
      return { ok: true, json: async () => ({ daily: { temperature_2m_max: [tempsByCall[call]] } }) };
    });
    vi.stubGlobal('fetch', f);
    const w = await getWeather(0, 0, isoDaysFromToday(60));
    expect(w).toEqual({ tempC: 25, isEstimate: true }); // (20+30+25)/3 = 25
  });

  it('falls back to the historical average when the forecast API returns no usable value within the 16-day window', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ daily: {} }) }) // forecast: no temp field
      .mockResolvedValue({ ok: true, json: async () => ({ daily: { temperature_2m_max: [26] } }) }); // historical fallback (x5 years)
    vi.stubGlobal('fetch', f);
    const w = await getWeather(13.7563, 100.5018, isoDaysFromToday(10));
    expect(w).toEqual({ tempC: 26, isEstimate: true });
    expect(f.mock.calls[0][0]).toContain('api.open-meteo.com/v1/forecast');
    expect(f.mock.calls[1][0]).toContain('archive-api.open-meteo.com');
  });

  it('passes an abort signal so a hanging upstream request cannot stall the caller indefinitely', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ daily: { temperature_2m_max: [20] } }) });
    vi.stubGlobal('fetch', f);
    await getWeather(0, 0, isoDaysFromToday(3));
    const [, init] = f.mock.calls[0];
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });
});
