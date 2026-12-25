#!/bin/sh
# リポジトリを作業用の場所へ写し（.git・node_modules・reports を除く。node_modules はシンボリックリンク）、plans.patch を当てる
# 使い方: sh makeTree.sh [写し先]   （元のリポジトリは読むだけ）
set -eu
H=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$H/../../.." && pwd)
TREE=${1:-/tmp/contact-memory-tree}
[ ! -e "$TREE" ] || { echo "すでにある: $TREE（消してからやり直す）" >&2; exit 1; }
mkdir -p "$TREE"
(cd "$REPO" && tar -cf - --exclude=./.git --exclude=./node_modules --exclude=./reports .) | (cd "$TREE" && tar -xf -)
ln -s "$REPO/node_modules" "$TREE/node_modules"
(cd "$TREE" && patch -p1 < "$H/plans.patch")
echo "$TREE"
