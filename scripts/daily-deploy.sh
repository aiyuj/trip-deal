#!/bin/zsh
# (보조) 맥 파트너 API로 전 목적지 스냅샷 + 제휴 마이링크를 기록해 저장소에 푸시한다. ~/Projects/.automation/run-all.sh 가 실행.
# 주 수집은 GitHub Actions(.github/workflows/mcp-snapshot.yml, 공개 MCP, 3시간마다). 배포본은 저장소 main 의
# data/mrt-snapshot.json 을 직접 받아 쓰므로(lib/mrt/client.ts) 데이터 때문에 재배포할 필요는 없다.
export PATH="/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"
cd "$HOME/Projects/trip-deal" || exit 1
echo "=== trip-deal $(date '+%Y-%m-%d %H:%M:%S')"
has_remote=0; git remote get-url origin >/dev/null 2>&1 && has_remote=1
if [ $has_remote = 1 ]; then git pull -q --rebase origin main || { echo "저장소 받기 실패"; exit 1; }; fi
set -a; . ./.env.local; set +a
out=$(MRT_MODE=record npx tsx scripts/mrt-snapshot.ts 2>&1) || { echo "$out"; echo "파트너 API 스냅샷 실패(IP 미등록 등) — Actions 데이터 유지"; git checkout -- data/mrt-snapshot.json 2>/dev/null; exit 1; }
echo "$out"
same=$(node -e '
  const fs=require("fs"),cp=require("child_process");
  const strip=s=>{const j=JSON.parse(s);delete j.generatedAt;delete j.source;return JSON.stringify(j)};
  console.log(strip(cp.execSync("git show HEAD:data/mrt-snapshot.json",{maxBuffer:1<<26}).toString())===strip(fs.readFileSync("data/mrt-snapshot.json","utf8"))?1:0)')
if [ "$same" = "1" ]; then git checkout -- data/mrt-snapshot.json; echo "가격 변화 없음"; exit 0; fi
if [ $has_remote = 0 ]; then
  # 아직 GitHub 저장소가 없을 때(예전 방식): 빌드 확인 → 커밋 → 맥에서 직접 배포
  npx next build --webpack > /tmp/trip-deal-build.out 2>&1 || { echo "빌드 실패 — 데이터 되돌림"; tail -5 /tmp/trip-deal-build.out; git checkout -- data/mrt-snapshot.json; exit 1; }
  git add data/mrt-snapshot.json && git -c user.name=dksdb40 -c user.email=dksdb40@gmail.com commit -qm "MRT 가격 스냅샷 $(date +%Y-%m-%d)"
  vercel deploy --prod --yes > /tmp/trip-deal-deploy.out 2>&1 && grep -oE "Aliased +https://[^ ]+" /tmp/trip-deal-deploy.out || { echo "배포 실패"; tail -5 /tmp/trip-deal-deploy.out; exit 1; }
  exit 0
fi
git add data/mrt-snapshot.json
git -c user.name=dksdb40 -c user.email=dksdb40@gmail.com commit -qm "MRT 파트너 API 스냅샷 $(date '+%F %H:%M') [skip ci]"
git pull -q --rebase -X theirs origin main && git push -q origin HEAD:main && echo "파트너 스냅샷 푸시 완료" || { echo "푸시 실패"; exit 1; }
