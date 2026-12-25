#!/bin/sh
# すべての走行（4並列）。先に makeTree.sh で写しを作る。使い方: sh runAll.sh [写し先]
# 順：影の比較（K0 本体）→ 元のリポジトリの指紋 → 影の検算（本体 K1,K2,K3,K5,K6）→ 自然走行（シードごと）
H=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$H/../../.." && pwd)
TREE=${1:-/tmp/contact-memory-tree}
RAW="$H/../raw"
mkdir -p "$RAW/log"
jobs() {
  for s in 1598 1000 4242; do echo "shadowRun $s 1500 K0 shadow_K0_$s $TREE"; done
  echo "natural 1598 1500 K0 original_1598 $REPO"
  echo "natural 1598 1500 K0 natural_K0_1598 $TREE"
  for p in K1 K2 K3 K5 K6; do echo "shadowRun 1598 1100 $p verify_${p}_1598 $TREE"; done
  for s in 1598 1000 4242; do
    for p in K0 K1 K2 K3 K4 K4p K5 K6 C16; do
      [ "$s $p" = "1598 K0" ] || echo "natural $s 1500 $p natural_${p}_$s $TREE"
    done
  done
}
export H RAW
jobs | xargs -P 4 -L 1 sh -c 'cd "$5" && TREE="$5" "$5/node_modules/.bin/tsx" --max-old-space-size=3500 "$H/$0.ts" "$1" "$2" "$3" "$RAW/$4.json" > "$RAW/log/$4.log" 2>&1; echo "$4 exit=$? $(date +%T)" >> "$RAW/log/done.txt"'
echo ALL-DONE
