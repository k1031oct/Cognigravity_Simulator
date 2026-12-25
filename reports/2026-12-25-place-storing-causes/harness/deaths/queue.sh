#!/bin/bash
# 1行 = "ラベル 写し シード k COG_OFF"
S=$S
one() { read -r label copy seed k off <<<"$1"; grep -qs "^done" $S/p2/raw/$label.txt && { echo "$label skip"; return; }; [ "$off" = "-" ] && off=""; cd $S/wt/$copy && COG_OFF="$off" npx tsx scripts/p2/run.ts $seed 6 $k $S/p2/raw/$label > $S/p2/raw/$label.err 2>&1; echo "$label exit $? $(date +%T)"; }
export -f one; export S
grep -v '^#' "$1" | xargs -d '\n' -P 3 -I{} bash -c 'one "$@"' _ {}
