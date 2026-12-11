import { writeFileSync } from 'node:fs';
import path from 'node:path';
import snapshotFile from '@/data/mrt-snapshot.json';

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

// MRT 파트너 Open API는 등록된 공인 IP에서만 호출할 수 있다(2026-11 보안 정책, Cloudflare 403).
// Vercel은 고정 IP가 없어서 배포본은 API를 직접 부르지 않고, 등록된 맥에서 미리 받아 둔
// data/mrt-snapshot.json 만 읽는다(기본 'snapshot' 모드). 맥의 scripts/mrt-snapshot.ts 가
// 'record' 모드로 실제 호출을 하며 그 결과를 같은 키로 적어 둔다. 'live'는 테스트·로컬 확인용.
export type MrtMode = 'snapshot' | 'record' | 'live';
export function mrtMode(): MrtMode {
  const m = process.env.MRT_MODE;
  return m === 'record' || m === 'live' ? m : 'snapshot';
}

export interface Snapshot {
  generatedAt: string | null;
  entries: Record<string, unknown>;
}

export const SNAPSHOT_PATH = path.join(process.cwd(), 'data', 'mrt-snapshot.json');
const recorded: Snapshot = { generatedAt: null, entries: {} };

function loadSnapshot(): Snapshot {
  return snapshotFile as Snapshot;
}

export function snapshotGeneratedAt(): string | null {
  return loadSnapshot().generatedAt;
}

// 같은 요청은 같은 키. calendar 엔드포인트는 startDate/endDate를 무시하고 항상 "오늘부터 6일"을
// 돌려주므로(flights.ts 주석 참고) 날짜를 키에서 빼서 하루 한 번만 받아도 모든 날짜 조회가 맞는다.
export function snapshotKey(apiPath: string, body: unknown): string {
  const b = { ...(body as Record<string, unknown>) };
  if (apiPath === '/v1/products/flight/calendar') { delete b.startDate; delete b.endDate; }
  const sorted = Object.keys(b).sort().reduce<Record<string, unknown>>((o, k) => { o[k] = b[k]; return o; }, {});
  return `${apiPath}|${JSON.stringify(sorted)}`;
}

export function beginRecording(): void {
  recorded.generatedAt = new Date().toISOString();
  recorded.entries = {};
}

// 기록된 항목을 저장 전에 가공할 때(예: 공항 사전을 필요한 코드만 남기기)
export function editRecorded(key: string, fn: (v: unknown) => unknown): void {
  if (key in recorded.entries) recorded.entries[key] = fn(recorded.entries[key]);
}

export function flushSnapshot(): { path: string; count: number } {
  const count = Object.keys(recorded.entries).length;
  writeFileSync(SNAPSHOT_PATH, JSON.stringify(recorded));
  return { path: SNAPSHOT_PATH, count };
}

async function liveCall<T>(apiPath: string, body: unknown, revalidate: number): Promise<T> {
  const key = process.env.MRT_API_KEY;
  if (!key) throw new MrtApiError(500, 'MRT_API_KEY is not configured');
  const base = process.env.MRT_API_BASE ?? 'https://partner-ext-api.myrealtrip.com';

  const res = await fetch(`${base}${apiPath}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    next: { revalidate },
  });

  if (!res.ok) throw new MrtApiError(res.status, `MRT ${apiPath} failed with ${res.status}`);
  const json = (await res.json()) as Envelope<T>;
  if (json.result && json.result.status !== 200) {
    throw new MrtApiError(json.result.status, json.result.message ?? 'MRT error');
  }
  return json.data;
}

export async function mrtPost<T>(apiPath: string, body: unknown, revalidate: number): Promise<T> {
  const mode = mrtMode();
  if (mode === 'live') return liveCall<T>(apiPath, body, revalidate);
  const key = snapshotKey(apiPath, body);
  if (mode === 'record') {
    const data = await liveCall<T>(apiPath, body, revalidate);
    recorded.entries[key] = data;
    return data;
  }
  const entries = loadSnapshot().entries;
  if (key in entries) return entries[key] as T;
  throw new MrtApiError(503, `MRT snapshot has no entry for ${apiPath}`);
}
