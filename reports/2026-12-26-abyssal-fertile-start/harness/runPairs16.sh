#!/bin/sh
# 16組×4方式を、組と方式ごとに別プロセスで走らせる。使い方: sh runPairs16.sh 出力先 並列数
O=$1; P=$2
H=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$O"
O=$(cd "$O" && pwd)
: > "$O/_status.txt"
cd "$H/../../.." || exit 1
KEYS=$(npx tsx "$H/pairs16.ts" list) || exit 1
for k in $KEYS; do for m in entry before eve control; do echo "$m $k"; done; done |
  O="$O" H="$H" xargs -P "$P" -n 2 sh -c 'n="$1_$(echo "$2" | tr ":" "_")"; npx tsx "$H/pairs16.ts" "$1" "$2" > "$O/$n.jsonl" 2> "$O/$n.err"; echo "$n exit=$?" >> "$O/_status.txt"' _
echo done >> "$O/_status.txt"
