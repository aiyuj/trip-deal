export interface WeatherInfo {
  tempC: number;
  isEstimate: boolean;
}

interface DailyMaxResponse {
  daily?: { temperature_2m_max?: number[] };
}

function daysFromToday(dateStr: string): number {
  const target = new Date(`${dateStr}T00:00:00Z`).getTime();
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((target - todayUtc) / 86_400_000);
}

// Open-Meteo는 실패(에러) 응답엔 늦어도 실패하지 않는 "행"(hang) 상황을 별도로 방어해야
// enrichDeal(홈 피드 렌더링 경로)가 외부 API 하나에 통째로 막히지 않는다.
const FETCH_TIMEOUT_MS = 3000;

async function fetchForecastTemp(lat: number, lon: number, date: string): Promise<number | null> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max&timezone=auto&start_date=${date}&end_date=${date}`;
  try {
    const res = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) return null;
    const json = (await res.json()) as DailyMaxResponse;
    const v = json.daily?.temperature_2m_max?.[0];
    return typeof v === 'number' ? v : null;
  } catch {
    return null;
  }
}

async function fetchHistoricalAverageTemp(lat: number, lon: number, date: string): Promise<number | null> {
  const [, month, day] = date.split('-');
  const thisYear = new Date().getUTCFullYear();
  const years = [1, 2, 3, 4, 5].map(n => thisYear - n);
  const temps = await Promise.all(years.map(async year => {
    const d = `${year}-${month}-${day}`;
    const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max&timezone=auto&start_date=${d}&end_date=${d}`;
    try {
      const res = await fetch(url, { next: { revalidate: 60 * 60 * 24 * 30 }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      if (!res.ok) return null;
      const json = (await res.json()) as DailyMaxResponse;
      return json.daily?.temperature_2m_max?.[0] ?? null;
    } catch {
      return null;
    }
  }));
  const valid = temps.filter((t): t is number => t !== null);
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

export async function getWeather(lat: number, lon: number, date: string): Promise<WeatherInfo | null> {
  const days = daysFromToday(date);
  if (days >= 0 && days <= 16) {
    const t = await fetchForecastTemp(lat, lon, date);
    if (t !== null) return { tempC: Math.round(t), isEstimate: false };
    // 예보 API가 이 경계에서 값을 안 주면(예: 지평선 끝자락), 과거 평균으로 폴백한다.
  }
  const t = await fetchHistoricalAverageTemp(lat, lon, date);
  return t !== null ? { tempC: Math.round(t), isEstimate: true } : null;
}
