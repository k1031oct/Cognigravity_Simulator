#!/bin/sh
# 使い方：deaths_queue.sh <待ち行列>   行：<worktree名> <日数> <出力名> <k>
D=/home/user/base/reports/2026-12-26-store-chain
xargs -P2 -n4 sh -c 'cd /home/user/wt/deaths_$0 && ROOT=$PWD node_modules/.bin/tsx '"$D"'/deaths_ledger.ts 1001 $1 '"$D"'/deaths_$2.jsonl $3 > '"$D"'/deaths_$2.log 2>&1; echo "done $2 $?"' < "$1"
