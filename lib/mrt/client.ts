export class MrtApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'MrtApiError';
  }
}

interface Envelope<T> {
  data: T;
  result?: { status: number; message?: string };
}

export async function mrtPost<T>(path: string, body: unknown, revalidate: number): Promise<T> {
  const key = process.env.MRT_API_KEY;
  if (!key) throw new MrtApiError(500, 'MRT_API_KEY is not configured');
  const base = process.env.MRT_API_BASE ?? 'https://partner-ext-api.myrealtrip.com';

  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    next: { revalidate },
  });

  if (!res.ok) throw new MrtApiError(res.status, `MRT ${path} failed with ${res.status}`);
  const json = (await res.json()) as Envelope<T>;
  if (json.result && json.result.status !== 200) {
    throw new MrtApiError(json.result.status, json.result.message ?? 'MRT error');
  }
  return json.data;
}
