#!/bin/sh
# すべての走行（同時2本）。S は写しの置き場（oldhook＝f8ea834+plans.patch、hook＝2ddd740+plans.patch+probe-myguess.patch、base＝2ddd740、impl＝868c057）
# 使い方: S=置き場 sh runAll.sh
H=$(cd "$(dirname "$0")" && pwd)
RAW="$H/../raw"
mkdir -p "$RAW/log"
jobs() {
  # スクリプト 木 シード 出力名 [本体の候補]
  for s in 1598 1000 4242; do
    echo "gateRun oldhook $s oldhook_K0_$s K0"
    echo "gateRun hook $s hook_K0_$s K0"
    echo "gateRun hook $s hook_K4_$s K4"
    echo "fp impl $s impl_$s"
    if [ $s = 1598 ]; then
      echo "fp base 1598 base_1598"
      echo "fp impl 1598 impl_1598_again"
    fi
  done
}
export H RAW S
jobs | xargs -P 2 -L 1 sh -c '
  if [ "$0" = gateRun ]; then set -- "$2" 1500 "$4" "$RAW/$3.json" "$1" "$3"; else set -- "$2" 1500 "$RAW/$3.json" "$1" "$3"; fi
  if [ "$0" = gateRun ]; then tree=$5; name=$6; a="$1 $2 $3 $4"; else tree=$4; name=$5; a="$1 $2 $3"; fi
  cd "$S/$tree" && TREE="$S/$tree" node_modules/.bin/tsx --max-old-space-size=3500 "$H/$0.ts" $a > "$RAW/log/$name.log" 2>&1
  echo "$name exit=$? $(date +%T)" >> "$RAW/log/done.txt"'
echo "ALL-DONE $(date +%T)" >> "$RAW/log/done.txt"
