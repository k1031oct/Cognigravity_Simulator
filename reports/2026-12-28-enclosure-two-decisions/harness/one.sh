#!/usr/bin/env bash
# one.sh <木> <名前> <引数…>
S=<作業場所>
t=$1 n=$2; shift 2; cd $S/$t; mkdir -p $S/reg/$t/.st; t0=$(date +%s)
timeout -k 10 5400 npx tsx "$@" > $S/reg/$t/$n.txt 2>&1 </dev/null; rc=$?
note=ok; [ $rc -ne 0 ] && note=fail; [ $rc -eq 124 ] && note=timeout
printf '%s\t%s\t%s\t0\t%s\n' $n $rc $(( $(date +%s)-t0 )) $note > $S/reg/$t/.st/$n.tsv
