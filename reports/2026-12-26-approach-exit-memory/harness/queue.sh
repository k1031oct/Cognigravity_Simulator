#!/usr/bin/env bash
# 使い方: queue.sh <作業場所>。base・impl の回帰（store-way と同じ101本）と自然走行3本を、長い順に1つの列へ並べ、同時 JOBS 本で流す
export S=${1:?} TMO=${TMO:-900} CAP=5000000
one() { # 側 名前 引数…
  t=$1 name=$2; shift 2; R=$S/reg/$t; cd $S/$t; lim=$TMO; [[ $name = natural_* ]] && lim=6000
  t0=$(date +%s)
  timeout -k 10 $lim npx tsx "$@" 2>&1 </dev/null | { head -c $CAP > $R/$name.txt; wc -c > $R/.st/$name.drop; }
  rc=${PIPESTATUS[0]}; note=ok; [ $rc -ne 0 ] && note=fail; { [ $rc -eq 124 ] || [ $rc -eq 137 ]; } && note=timeout_or_killed
  printf '%s\t%s\t%s\t%s\t%s\n' $name $rc $(($(date +%s)-t0)) "$(cat $R/.st/$name.drop)" $note > $R/.st/$name.tsv
}
export -f one
for t in base impl; do mkdir -p $S/reg/$t/.st; cd $S/$t
  { for f in scripts/*/*StructureCheck.ts scripts/*StructureCheck.ts; do [ -f "$f" ] && echo "$(basename $f .ts) $f"; done
    echo "genesisSmoke scripts/geography/genesisSmoke.ts 1000 86400"
    echo "timescale_smoke scripts/timescale/smoke.ts"
    for s in 1000 1001 1296; do echo "placeStoreCheck_$s scripts/fields/placeStoreCheck.ts $s"; done
    for f in scripts/*Verification.ts; do if grep -qF 'process.argv[1]' $f; then echo "$(basename $f .ts) $f"; else echo "$(basename $f .ts) $S/tools/call.mts $S/$t/$f"; fi; done
  } | grep -vE "^(decomposer|desire|language|multiSeed|player|speciesTraits|venue)Verification" | sed "s/^/$t /"
done > $S/reg/all.txt
L='(governmentChain|survivalSection|territory)Verification'
{ echo "base natural_a scripts/timescale/parked.ts 1001 10 exact"; echo "impl natural_a scripts/timescale/parked.ts 1001 10 exact"; echo "impl natural_b scripts/timescale/parked.ts 1001 10 exact"
  grep -E " $L" $S/reg/all.txt; grep -E " genesisSmoke" $S/reg/all.txt; grep -vE " ($L|genesisSmoke)" $S/reg/all.txt; } > $S/reg/jobs.txt
date +%s > $S/reg/t0
xargs -P ${JOBS:-4} -L 1 bash -c 'one "$@"' _ < $S/reg/jobs.txt
for t in base impl; do { printf 'name\trc\tsec\tdropped_bytes\tnote\n'; cat $S/reg/$t/.st/*.tsv | grep -v ^natural | sort; } > $S/reg/$t/status.tsv; done
echo "wall $(($(date +%s)-$(cat $S/reg/t0)))秒 $(wc -l < $S/reg/jobs.txt)本"
