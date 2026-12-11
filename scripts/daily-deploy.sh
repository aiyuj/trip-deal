#!/bin/zsh
# 매일 MRT 가격 스냅샷 → 바뀌었으면 커밋·배포. ~/Projects/.automation/run-all.sh 가 실행.
export PATH="/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"
cd "$HOME/Projects/trip-deal" || exit 1
echo "=== trip-deal $(date '+%Y-%m-%d %H:%M:%S')"
set -a; . ./.env.local; set +a
out=$(MRT_MODE=record npx tsx scripts/mrt-snapshot.ts 2>&1) || { echo "$out"; echo "스냅샷 실패 — 이전 데이터 유지"; git checkout -- data/mrt-snapshot.json 2>/dev/null; exit 1; }
echo "$out"
# generatedAt 만 바뀐 경우는 재배포하지 않는다
if [ -z "$(git diff -I '"generatedAt"' --stat -- data/mrt-snapshot.json)" ]; then
  git checkout -- data/mrt-snapshot.json; echo "가격 변화 없음"; exit 0
fi
npx next build --webpack > /tmp/trip-deal-build.out 2>&1 || { echo "빌드 실패 — 데이터 되돌림"; tail -5 /tmp/trip-deal-build.out; git checkout -- data/mrt-snapshot.json; exit 1; }
git add data/mrt-snapshot.json && git commit -qm "MRT 가격 스냅샷 $(date +%Y-%m-%d)"
vercel deploy --prod --yes > /tmp/trip-deal-deploy.out 2>&1 && grep -oE "Aliased +https://[^ ]+" /tmp/trip-deal-deploy.out || { echo "배포 실패"; tail -5 /tmp/trip-deal-deploy.out; exit 1; }
