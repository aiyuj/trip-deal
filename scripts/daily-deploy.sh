#!/bin/zsh
# (보조) 맥에서 파트너 API로만 할 수 있는 일을 해서 저장소에 푸시한다. ~/Projects/.automation/run-all.sh 가 매일 실행.
#  1) 제휴 링크: 저장소 최신 가격 스냅샷(공개 MCP, GitHub Actions 3시간마다)의 상세 페이지 최저가 날짜마다
#     노선·날짜별 마이링크를 발급 → data/mrt-links.json (scripts/mrt-links.ts)
#  2) 파트너 스냅샷: 전 목적지 bulk-lowest 등 → data/mrt-snapshot.json (scripts/mrt-snapshot.ts). 실패해도 1)은 푸시.
# 배포본은 두 파일 모두 저장소 main 에서 직접 받아 쓰므로(lib/mrt/client.ts, lib/mrt/links-store.ts) 재배포 불필요.
export PATH="/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"
cd "$HOME/Projects/trip-deal" || exit 1
echo "=== trip-deal $(date '+%Y-%m-%d %H:%M:%S')"
has_remote=0; git remote get-url origin >/dev/null 2>&1 && has_remote=1
if [ $has_remote = 1 ]; then git pull -q --rebase origin main || { echo "저장소 받기 실패"; exit 1; }; fi
set -a; . ./.env.local; set +a
commit() { git -c user.name=dksdb40 -c user.email=dksdb40@gmail.com commit -qm "$1"; }

# 1) 최신(MCP) 스냅샷 기준 제휴 링크
links_out=$(npx tsx scripts/mrt-links.ts 2>&1); links_rc=$?
echo "$links_out"
if [ $links_rc -ne 0 ]; then git checkout -- data/mrt-links.json 2>/dev/null; echo "제휴 링크 발급 실패(IP 미등록 등)"; exit 1; fi
if ! git diff --quiet -- data/mrt-links.json; then git add data/mrt-links.json && commit "제휴 링크 갱신 $(date '+%F %H:%M') [skip ci]"; fi

# 2) 파트너 API 스냅샷
snap_note=""
if out=$(MRT_MODE=record npx tsx scripts/mrt-snapshot.ts 2>&1); then
  echo "$out"
  same=$(node -e '
    const fs=require("fs"),cp=require("child_process");
    const strip=s=>{const j=JSON.parse(s);delete j.generatedAt;delete j.source;return JSON.stringify(j)};
    console.log(strip(cp.execSync("git show HEAD:data/mrt-snapshot.json",{maxBuffer:1<<26}).toString())===strip(fs.readFileSync("data/mrt-snapshot.json","utf8"))?1:0)')
  if [ "$same" = "1" ]; then git checkout -- data/mrt-snapshot.json; snap_note="가격 변화 없음"
  else git add data/mrt-snapshot.json && commit "MRT 파트너 API 스냅샷 $(date '+%F %H:%M') [skip ci]" && snap_note="파트너 스냅샷 갱신"; fi
else
  echo "$out"; git checkout -- data/mrt-snapshot.json 2>/dev/null; snap_note="파트너 스냅샷 실패 — Actions 데이터 유지"
fi

summary="$(echo "$links_out" | tail -1) / $snap_note"
if [ $has_remote = 0 ]; then
  # 아직 GitHub 저장소가 없을 때(예전 방식): 빌드 확인 → 맥에서 직접 배포
  npx next build --webpack > /tmp/trip-deal-build.out 2>&1 || { echo "빌드 실패"; tail -5 /tmp/trip-deal-build.out; exit 1; }
  vercel deploy --prod --yes > /tmp/trip-deal-deploy.out 2>&1 && grep -oE "Aliased +https://[^ ]+" /tmp/trip-deal-deploy.out || { echo "배포 실패"; tail -5 /tmp/trip-deal-deploy.out; exit 1; }
  exit 0
fi
if [ "$(git rev-list --count origin/main..HEAD)" = "0" ]; then echo "푸시할 변화 없음 — $summary"; exit 0; fi
git pull -q --rebase -X theirs origin main && git push -q origin HEAD:main && echo "푸시 완료 — $summary" || { echo "푸시 실패"; exit 1; }
