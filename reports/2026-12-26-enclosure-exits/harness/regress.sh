#!/usr/bin/env bash
# 使い方: regress.sh <base|impl> [名前の正規表現（指定した確認だけ走らせ直す）]
# 環境変数: JOBS（同時本数、既定2） TMO（1本の打ち切り秒、既定900） CAP（出力の上限バイト、既定5000000）
S=<作業場所>
tree=${1:?base か impl}; filt=${2:-.}
case $tree in base|impl) ;; *) echo "base か impl" >&2; exit 2;; esac
export T=$S/$tree R=$S/reg/$tree TMO=${TMO:-900} CAP=${CAP:-5000000}
mkdir -p $R/.st; [ "$filt" = . ] && rm -f $R/.st/* $R/*.txt
: > $R/.start
cd $T || exit 2
{
  for f in scripts/*/*StructureCheck.ts scripts/*StructureCheck.ts; do [ -f "$f" ] && echo "$(basename $f .ts) $f"; done
  echo "genesisSmoke scripts/geography/genesisSmoke.ts 1000 86400"
  echo "timescale_smoke scripts/timescale/smoke.ts"
  for s in 1000 1001 1296; do echo "placeStoreCheck_$s scripts/fields/placeStoreCheck.ts $s"; done
  for f in scripts/*Verification.ts; do
    if grep -qF 'process.argv[1]' $f; then echo "$(basename $f .ts) $f"; else echo "$(basename $f .ts) $S/tools/call.mts $T/$f"; fi
  done
} | grep -vE "^(governmentChain|survivalSection|territory|birthChain|decomposer|desire|language|multiSeed|player|speciesTraits|venue)Verification" | grep -E "^[^ ]*($filt)" > $R/jobs.txt
one() {
  name=$1; shift
  cd $T
  t0=$(date +%s.%N)
  timeout -k 10 $TMO npx tsx "$@" 2>&1 </dev/null | { head -c $CAP > $R/$name.txt; wc -c > $R/.st/$name.drop; }
  rc=${PIPESTATUS[0]}
  t1=$(date +%s.%N)
  drop=$(cat $R/.st/$name.drop)
  note=ok; [ $rc -ne 0 ] && note=fail; { [ $rc -eq 124 ] || [ $rc -eq 137 ]; } && note=timeout_or_killed
  printf '%s\t%s\t%.0f\t%s\t%s\n' "$name" "$rc" "$(echo "$t1 - $t0" | bc)" "$drop" "$note" > $R/.st/$name.tsv
  echo "$(date +%T) $name rc=$rc"
}
export -f one
w0=$(date +%s)
xargs -P ${JOBS:-2} -L 1 bash -c 'one "$@"' _ < $R/jobs.txt
w1=$(date +%s)
{ printf 'name\trc\tsec\tdropped_bytes\tnote\n'; cat $R/.st/*.tsv | sort; } > $R/status.tsv
echo "wall=$((w1-w0))s jobs=$(wc -l < $R/jobs.txt) load=$(cut -d' ' -f1-3 /proc/loadavg)" | tee -a $R/wall.txt
echo "実行中に写しの中で作成・更新されたファイル:"; find $T -newer $R/.start -type f -not -path '*/node_modules/*' | head -20 | tee $R/written.txt
