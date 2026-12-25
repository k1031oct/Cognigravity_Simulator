#!/bin/sh
# 部品別の通過状況：scripts/verifySimulation.ts の末尾の呼び出しを、名前で1つだけ呼ぶ形に写して（一時ファイル）、部品ごとに別プロセスで走らせる。
# 1つの部品の失敗が後の部品を隠さないようにするため。部品の中身は変えない。
# 使い方: sh runParts.sh 作業木 出力先 並列数
W=$1; O=$2; P=$3
mkdir -p "$O"
SRC="$W/scripts/verifySimulation.ts"; TMP="$W/scripts/__part.ts"
PARTS=$(grep -oE '^run[A-Za-z]+\(\);' "$SRC" | tr -d '();')
{ grep -vE '^run[A-Za-z]+\(\);' "$SRC"
  echo "const PARTS: Record<string, () => void> = { $(echo $PARTS | sed 's/ /, /g') };"
  echo 'PARTS[process.argv[2]]();'; } > "$TMP"
echo "$PARTS" | (cd "$W" && O="$O" xargs -P "$P" -n 1 sh -c 't=$(date +%s); npx tsx scripts/__part.ts "$1" > "$O/$1.txt" 2>&1; c=$?; echo "$1 exit=$c $(( $(date +%s) - t ))秒" >> "$O/_status.txt"' _)
rm -f "$TMP"
echo done >> "$O/_status.txt"
