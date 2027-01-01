// 맥(파트너 API 허용 IP)에서 최신 가격 스냅샷(공개 MCP, Actions가 3시간마다 갱신)의 상세 페이지 최저가 날짜마다
// 제휴 단축링크(/v1/mylink)를 발급해 data/mrt-links.json 에 적는다. 사이트는 lib/mrt/links-store.ts 로 읽는다.
// 실행: (.env.local 로드 후) npx tsx scripts/mrt-links.ts   — scripts/daily-deploy.sh 가 매일 실행.
// 노선당 LINKS_PER_ROUTE 개 날짜(1위=지금 보이는 날짜, 나머지=가격이 바뀌면 최저가가 될 차순위)를 발급해 둔다.
// 이미 있는 링크는 다시 발급하지 않고, 출발일이 지난 건 지운다.
process.env.MRT_MODE = 'live';

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { SNAPSHOT_PATH, MrtApiError, type Snapshot } from '@/lib/mrt/client';
import { createMylink } from '@/lib/mrt/mylink';
import { landingUrl } from '@/lib/mrt/mcp';
import { linkKey, pickLinkTargets, pruneLinks, type LinksFile } from '@/lib/mrt/links';

const LINKS_PATH = path.join(process.cwd(), 'data', 'mrt-links.json');
const PER_ROUTE = Number(process.env.LINKS_PER_ROUTE ?? 5);
const CONCURRENCY = 4;

async function main() {
  if (!process.env.MRT_API_KEY) throw new Error('MRT_API_KEY 없음 — .env.local 을 읽고 실행할 것');
  const snap = JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf8')) as Snapshot;
  let prev: LinksFile = { generatedAt: null, links: {} };
  try { prev = JSON.parse(readFileSync(LINKS_PATH, 'utf8')) as LinksFile; } catch { /* 첫 실행 */ }
  const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const links = pruneLinks(prev.links ?? {}, today);

  const targets = pickLinkTargets(snap, { perRoute: PER_ROUTE }).filter(t => t.dep >= today && !links[linkKey(t.to, t.dep, t.ret)]);
  let made = 0, failed = 0, blocked = false, i = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (i < targets.length && !blocked) {
      const t = targets[i++];
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          links[linkKey(t.to, t.dep, t.ret)] = await createMylink(landingUrl(t.to, t.dep, t.ret));
          made++;
          break;
        } catch (e) {
          const status = e instanceof MrtApiError ? e.status : 0;
          if (status === 403) { blocked = true; break; }
          if (attempt === 3) { failed++; console.warn(`⚠️ ${t.to} ${t.dep}: ${(e as Error).message}`); break; }
          await new Promise(r => setTimeout(r, status === 429 ? 3000 * attempt : 800));
        }
      }
    }
  }));
  if (blocked) throw new Error('403 — 파트너 API IP 미등록 또는 차단, 링크 파일 그대로');

  const shown = pickLinkTargets(snap, { perRoute: 1 });
  const covered = shown.filter(t => links[linkKey(t.to, t.dep, t.ret)]).length;
  const sorted = Object.fromEntries(Object.entries(links).sort(([a], [b]) => a.localeCompare(b)));
  const changed = JSON.stringify(sorted) !== JSON.stringify(prev.links ?? {});
  if (changed) writeFileSync(LINKS_PATH, JSON.stringify({ generatedAt: new Date().toISOString(), links: sorted }, null, 1) + '\n');
  console.log(`제휴 링크 새로 ${made}개(실패 ${failed}), 보관 ${Object.keys(sorted).length}개, 지금 보이는 최저가 날짜 ${covered}/${shown.length}곳 발급됨${changed ? '' : ' (변화 없음)'}`);
  if (failed > 0 && made === 0 && targets.length > 0) process.exit(2);
}

main().catch(e => { console.error(e.message); process.exit(1); });
