#!/bin/sh
# ハーネスBを組ごとに並列で走らせる。使い方: sh runB.sh 作業木 Aの出力先 Bの出力先 並列数
W=$1; A=$2; B=$3; P=$4
node -e 'for (const f of JSON.parse(require("fs").readFileSync(process.argv[1])).formations) console.log(f.pair)' "$A/summary.json" |
while read k; do echo "$k control 150"; echo "$k aged 800"; done |
(cd "$W" && xargs -P "$P" -n 3 sh -c 'npx tsx reports/2026-12-25-unseparated-pairs/harness/baseChain.ts "'"$A"'/summary.json" "$1" "$2" "$3" "'"$B"'/$1-$2.json"' _)
