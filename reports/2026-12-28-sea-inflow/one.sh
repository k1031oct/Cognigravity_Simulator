#!/bin/bash
# one.sh <base|after> <name>
S=/tmp/claude-0/-home-user-Cognigravity-Simulator/2da9d7c8-8730-570b-85ae-b4edab8cfafc/scratchpad
cd $S/$1; n=$2; t0=$SECONDS
if [ -f scripts/emergence/$n.ts ]; then c="scripts/emergence/$n.ts"; elif [ $n = birthChain ]; then c="scripts/birthChainVerification.ts"; else c="reports/2026-12-26-hunger-band5/runPart.ts $n"; fi
timeout ${LIM:-900} npx tsx $c > $S/reg/$1/$n.txt 2>&1; echo "$1 $n $? $((SECONDS-t0))" >> $S/reg/exit.txt
