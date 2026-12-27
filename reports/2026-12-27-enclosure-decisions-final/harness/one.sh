#!/usr/bin/env bash
# one.sh <名前> <木> <引数…>：1本走らせて出力・終了コード・秒を残す
S=<作業場所>
n=$1 t=$2; shift 2; cd $S/$t; t0=$(date +%s)
timeout -k 10 ${TMO:-9000} npx tsx "$@" > $S/out/$t/$n.txt 2>&1 </dev/null; rc=$?
printf '%s\t%s\t%s\t%s\n' $t $n $rc $(( $(date +%s)-t0 )) >> $S/out/status.tsv
