#!/bin/sh
# 残っていた自然走行9本（同時4本）。log.ts と写しの差分は ../2026-12-26-bond-record-crowding/harness/ のものをそのまま使う
# headsw＝07aaaac（src・scripts は 0bf25ba と同一）+log-head.patch+log-head-k0.patch。使い方: S=写しの置き場 [JOBS="シード:門 ..."] sh runMore.sh
H=$(cd "$(dirname "$0")" && pwd); RAW="$H/../raw"; LOG="$H/../../2026-12-26-bond-record-crowding/harness/log.ts"
export RAW S LOG
JOBS=${JOBS:-"1598:K0 1000:K0 4242:K0 7:K0 7:K4 42:K0 42:K4 2026:K0 2026:K4"}
for j in $JOBS; do echo "$j" | tr : ' '; done | xargs -P 4 -L 1 sh -c '
  cd "$S/headsw" || exit 1
  TREE="$S/headsw" node_modules/.bin/tsx --max-old-space-size=3500 "$LOG" "$0" 1500 "$1" "$RAW/hs_$1_$0" > "$RAW/log/hs_$1_$0.log" 2>&1
  echo "hs_$1_$0 exit=$? $(date +%T)" >> "$RAW/log/done.txt"'
echo "ALL-DONE $(date +%T)" >> "$RAW/log/done.txt"
