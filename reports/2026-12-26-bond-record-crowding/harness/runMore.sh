#!/bin/sh
# 追加の走行（同時3本）。headsw＝07aaaac+log-head.patch+log-head-k0.patch（門を K0 に戻せる写し）。使い方: S=置き場 sh runMore.sh
H=$(cd "$(dirname "$0")" && pwd); RAW="$H/../raw"
export H RAW S
for j in "1598 K0" "1000 K0" "4242 K0" "7 K0" "7 K4" "42 K0" "42 K4" "2026 K0" "2026 K4"; do echo "$j"; done | xargs -P 3 -L 1 sh -c '
  cd "$S/headsw" || exit 1
  TREE="$S/headsw" node_modules/.bin/tsx --max-old-space-size=3500 "$H/log.ts" "$0" 1500 "$1" "$RAW/hs_$1_$0" > "$RAW/log/hs_$1_$0.log" 2>&1
  echo "hs_$1_$0 exit=$? $(date +%T)" >> "$RAW/log/done.txt"'
echo "MORE-DONE $(date +%T)" >> "$RAW/log/done.txt"
