# 判断24の後始末：構造確認 attention #3・copresence E3 の fixture を推量前提に（notes）

- 基準コミット：e55a30ac19c92444e4cfdb939f282b01f7131eff（main。fetch 後に origin/main と一致を確認。未コミット変更なし）
- 実装コミット：a7787571bed54c64ee992ae16edde2fa6024d9b0（scripts/emergence/ の2ファイルのみ）
- 実行条件：Node v22.23.5、依存は `pnpm install --frozen-lockfile --ignore-scripts`（lockfile どおり）。構造確認は `npx tsx scripts/emergence/<名前>.ts`（シード1000の状態を強制。実走の事例ではない）
- src の差分：なし（`git diff e55a30a -- src` は空）。閾値・式・推量の形成経路（手がかりの更新経路）は触っていない
- シード測定（1000×3,000）：src が変わらないため行っていない（指示どおり）
- emergence の latest.md、監査レポート、判断23〜25のレポート、docs/ は書き換えていない

## 0. 型チェック・ビルド

- 型チェック（`./node_modules/.bin/tsc --noEmit -p .`）：失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any 2件）。基準（変更を stash した状態）でも同じ3件
- ビルド（`./node_modules/.bin/vite build`）：成功（dist/assets/index-O5wxYvqd.js 1,473.13 kB。前回報告と同じファイル名・大きさ）

## 1. 変更ファイルと変えた内容

| ファイル | 変更 |
| --- | --- |
| scripts/emergence/attentionStructureCheck.ts | #3 の各回で、A の接触の記憶（contacts）に N1・N2 への推量 guessW を置く（値は各々の W と同じ：N1=[0.9,0.9,0.9,0]、N2=[0.2,0.2,0.2,0]）。contacts を保存・復元の対象に追加。出力文に「推量での引力」と明記 |
| scripts/emergence/copresenceStructureCheck.ts | E3 の霧・晴れの両方で、A の接触の記憶に伴侶 B への推量 guessW=[-0.9,0.2,0.2,-0.9]（B の W と同じ）を置く。出力文に推量を持つことを明記 |

- 推量の置き方は wGuessForceStructureCheck の fixture と同じ（ContactMemory を直接置く既存の手段）。新しい推量形成の仕組み・新しい値・src の変更は要らなかった
- 確認する振る舞いの意味：#3 は「見えている注意対象が一般の最強引力の相手より優先される」、E3 は「伴侶の摩擦は知覚できたそばの1Tickだけ溜まる」のまま。判定式（#3：注意あり vx>0・注意なし vx<0、E3：晴れ>0 かつ霧=0）は変えていない。変わったのは、引力・摩擦の材料が相手の本物の W ではなく本人の推量になった点だけ（本物の W も fixture 上は従来どおり同じ値で置いたまま）

## 2. 対象2スクリプトの結果

| 構造確認 | 基準 e55a30a の不成立 | 今回の不成立 |
| --- | --- | --- |
| attentionStructureCheck（【不成立】の出現数） | 2（2件とも #3） | 0 |
| copresenceStructureCheck | 1（E3） | 0 |

基準の出力（#3・E3）：
```
3. W接近：引力 #112(左)=1.000 > #113(右)=0.700。注意対象＝#113（蓄積6・90mで見えている）：注意あり vx=0.00000（右へ＝注意対象へ。【不成立】、分類=一般の最強引力）／注意なし vx=0.00000（左へ＝一般の最強引力。【不成立】）
E3. 伴侶の摩擦（W4 の差の大きい伴侶・115m）：晴れ（知覚できる）で 0.0000、濃い霧（知覚できない）で 0.0000（知覚できたそばの1Tickだけ溜まる） 【不成立】
```
今回の出力：
```
3. W接近（A は #112・#113 について各々の W と同じ推量を持つ）：推量での引力 #112(左)=1.000 > #113(右)=0.700。注意対象＝#113（蓄積6・90mで見えている）：注意あり vx=0.00188（右へ＝注意対象へ。成立、分類=注意対象）／注意なし vx=-0.00269（左へ＝一般の最強引力。成立）
E3. 伴侶の摩擦（W4 の差の大きい伴侶・115m）：晴れ（知覚できる）で 0.0061、濃い霧（知覚できない）で 0.0000（A は B について W4 の差の大きい推量を持つ。知覚できたそばの1Tickだけ溜まる） 成立
```
- attention の他の項目（1・2・4〜6）、copresence の他の項目は基準と同じく成立

## 3. 近傍の構造確認（今回の実行）

| 構造確認 | 前回報告（e55a30a）の不成立 | 今回の不成立 | 終了コード |
| --- | --- | --- | --- |
| wGuessForceStructureCheck | 0 | 0 | 0 |
| nearPerceivedStructureCheck | 0 | 0 | 0 |
| mateConsentStructureCheck | 0 | 0 | 0 |

- これら3本のスクリプトと src は今回変えていない。新しい不成立は出ていない
- individualStructureCheck（P12）は範囲外として実行・変更していない

## 4. 未接続・失敗

- 型チェックの既存3件（socialRemainderStructureCheck.ts）は残っている（範囲外）
- 推量の値は fixture 上で相手の本物の W と同じ値に置いた。推量が本物とずれる場合の #3・E3 の振る舞いは確認していない（wGuessForceStructureCheck 側の範囲）
- 推量なし（contacts 空）の場合に #3・E3 がどうなるかは、基準の出力（引力斥力・W の項 0 で vx=0、摩擦 0）がそのまま該当する。今回の判定には含めていない
