# 海の民の「子を成せる窓の始まり」を寿命の8%にする（途中経過）

- 基準コミット：`c02c575`（main の先端と一致。未コミット変更なし。同じ作業の形跡なし）
- 実装コミット：`623571a`
- この版は途中経過。16組の再走と部品別の通過状況は測定中

## 変更

- `src/data/worldConstants.ts`：`AGE_LINES` に `fertileStart` を足した。海の民だけ 0.08、山の民・人間は 0.2。`adult` は3種族とも 0.2 のまま
- `src/models/WorldAgent.ts`：`isFertile` が `fertileStart` を読む。`isAdultAge` は不変。`ageWorkCapacity` の 0.08 は名前つき定数にしただけで値は同じ
- `src/models/NascentBody.ts`：測定の札（子を持てる年齢の前／後）の比べ先
- `scripts/birthChainVerification.ts`：区間「年齢（窓の重なり）」と対照2つ

## ここまでの生の数字

- 窓の重なり（16組、計算）：20%で 1/16 → 8%で 16/16（中央値 7.59年、偶数個の平均の取り方では 7.50年）
- 成人の線の照合：3種族×10,000点で `isAdultAge`・`isRationPriority`・`ageWorkCapacity`・`tooYoungToWork` の食い違い 0件。`isFertile` は海の民の [8%, 20%) だけが偽→真
- 出生の鎖：全区間が出口に到達、対照はすべて成立（exit 0）。新しい区間は 6/6
- 型チェック：既存3件のみ。`vite build`：成功
