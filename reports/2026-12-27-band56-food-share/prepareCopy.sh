#!/usr/bin/env bash
# 指定のコミットのきれいなコピーを作り、測定の呼び出しを入れ、走行の道具を置く。元のリポジトリは読むだけ。
# 使い方: bash prepareCopy.sh <commit> <destdir>    （NO_METER=1 なら呼び出しを入れない：ハッシュの照合用）
set -euo pipefail
[ $# -eq 2 ] || { echo "usage: $0 <commit> <destdir>" >&2; exit 1; }
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(git -C "$HERE" rev-parse --show-toplevel)"
COMMIT="$(git -C "$REPO" rev-parse --verify "$1^{commit}")"
DEST="$2"
if [ -e "$DEST" ] && [ -n "$(ls -A "$DEST")" ]; then echo "$DEST は空でない" >&2; exit 1; fi
mkdir -p "$DEST"
git -C "$REPO" archive "$COMMIT" | tar -x -C "$DEST"
ln -s "$REPO/node_modules" "$DEST/node_modules"
if [ "${NO_METER:-0}" != "1" ]; then python3 -I "$HERE/applyMeter.py" "$DEST"; fi
mkdir -p "$DEST/reports/2026-12-27-band56-food-share"
cp "$HERE/shareTrace.ts" "$HERE/hashOnly.ts" "$DEST/reports/2026-12-27-band56-food-share/"
echo "$COMMIT" > "$DEST/COMMIT"
echo "できた: $DEST （$COMMIT）"
