#!/bin/sh
# すべての走行（同時3本）。S は写しの置き場（k＝2ddd740+plans.patch+probe-myguess.patch+log-k.patch、head＝07aaaac+log-head.patch、headclean＝07aaaac）
# plans.patch と probe-myguess.patch は reports/2026-12-26-gate-by-bond/harness/。写しは git archive で作り、node_modules はリンク
# 使い方: S=置き場 sh runAll.sh
H=$(cd "$(dirname "$0")" && pwd)
RAW="$H/../raw"
FP="$H/../../2026-12-26-gate-by-bond/harness/fp.ts"
mkdir -p "$RAW/log"
jobs() {
  # 種類 木 シード 出力名 候補
  for s in 1598 1000 4242; do
    echo "log k $s k_K0_$s K0"
    echo "log k $s k_K4_$s K4"
    echo "log head $s head_$s K4"
  done
  for s in 1598 1000 4242; do echo "fp headclean $s headclean_$s -"; done
}
export H RAW S FP
jobs | xargs -P 3 -L 1 sh -c '
  cd "$S/$1" || exit 1
  if [ "$0" = log ]; then TREE="$S/$1" node_modules/.bin/tsx --max-old-space-size=3500 "$H/log.ts" "$2" 1500 "$4" "$RAW/$3" > "$RAW/log/$3.log" 2>&1
  else TREE="$S/$1" node_modules/.bin/tsx --max-old-space-size=3500 "$FP" "$2" 1500 "$RAW/$3.json" > "$RAW/log/$3.log" 2>&1; fi
  echo "$3 exit=$? $(date +%T)" >> "$RAW/log/done.txt"'
echo "ALL-DONE $(date +%T)" >> "$RAW/log/done.txt"
