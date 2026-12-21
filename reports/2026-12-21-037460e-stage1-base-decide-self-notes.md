# B-04：拠点を建てると決める drive を、決める本人の側だけで — 実装と生の測定

- 指示: 2026-12-21 の Muse 判断（監査 reports/2026-12-21-a15a2af-behavior-criteria-audit.md の B-04。ユーザーから判断を委任済み）
- 基準コミット: 8c7373fc32a68619b6ca6dd7df5175f6fdbacce7（判断24の後始末の報告。src は a778757 と同じ）。作業開始時のチェックアウトは claude/happy-cerf-3aw9t2（ccf2a6c。origin/main の祖先）で未コミット変更なし。origin/main を fetch して HEAD が 8c7373f と一致することを確かめ、main を origin/main に合わせてから作業した
- 実装コミット: 037460e71ff3c6d03f832d1cedc42ac12a52bc7f（main）
- 未コミット変更・競合・指示同士の矛盾: なし
- 自動生成の測定レポート: reports/2026-12-21-037460e-stage1-base-decide-self-main-base.md（reports/latest.md も同じ内容に差し替え）
- 測定コマンド: `node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base 8c7373fc32a68619b6ca6dd7df5175f6fdbacce7 --tag stage1-base-decide-self`（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
- 実行条件: シード1000 × 3,000 Tick、三機構すべて有効（全機能ON）。Node v22.23.5、CPU 4、並列度 2。依存は `pnpm install --frozen-lockfile --ignore-scripts`（lockfile どおり）
- 型チェック（`./node_modules/.bin/tsc --noEmit -p .`）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any 2件）。今回の変更による指摘はなし
  - 事実として：最初に lockfile なしの `npm install` で依存を入れた時は、型チェックの指摘が scripts/inspection/collect.ts(15,1) の1件に変わった（基準でも同じ1件）。依存を lockfile どおりに入れ直し、測定もやり直した。上の数字・自動生成レポートは入れ直した後のもの
- ビルド（`./node_modules/.bin/vite build`）: 成功（dist/assets/index-DSV_jhFA.js 1,473.82 kB）
- 構造確認（`npx tsx scripts/emergence/baseDecideSelfStructureCheck.ts`）: 不成立 0（下の 4章）
- 監査レポート・既存レポート・docs/ は書き換えていない

## 1. 実装の形（src/engine/Family.ts のみ）

| 項目 | 基準（8c7373f） | 今回（037460e） |
| --- | --- | --- |
| 誰が決めるか（builder） | 世界処理が `mother.energy >= father.energy ? mother : father`（二人の体力の比較） | 二人のそれぞれが本人の判定 `decidesToBuild(本人, 相手)` を持つ。母・父の順に見て、先に「決めた」本人が builder。体力の比較はしない |
| 体力の閾値 | builder.energy < BUILD_ENERGY(30) なら不可 | 本人の energy < 30 なら本人は決めない（値は同じ） |
| w4 | (max(0,母.w[3]) + max(0,父.w[3]))/2（二人の本物の W） | (max(0,本人.w[3]) + 相手の項)/2。相手の項＝本人の接触の記憶の推量 guessW の [3]（max(0,·)）、推量がなければ 0（判断24と同じ形。WInference.guessOf） |
| rel | (relationTo(母→父)+relationTo(父→母))/2 を [-1,1] | relationTo(本人→相手) を [-1,1]（本人の側だけ） |
| food | (foodHeld(母)+foodHeld(父))/6 + (母.satiety+父.satiety)/400 を [0,1] | foodHeld(本人)/6 + 本人.satiety/400 を [0,1]（相手の蓄え・食料値の項は 0。割る数 6・400 は同じ） |
| body | builder.energy/100 | 本人.energy/100 |
| hasElsewhere | usable(母.dwelling) \|\| usable(父.dwelling) | usable(本人.dwelling) \|\| （相手の住まいを本人が知っている時だけ usable(相手.dwelling)）。知っている＝`!!相手.dwelling && (perceivesPerson(本人,相手) \|\| remembersHomeOf(本人,相手.id))`（Exposure.processClothingCare の伴侶の住まいと同じ既存の経路） |
| drive の式・係数・上限 | (0.04+0.12·w4+0.08·max(0,rel))·(0.4+0.6·food)·(0.3+0.7·body)·(hasElsewhere?0.6:1) を [0,0.5] | 同じ |
| 抽選 | spaceHash(builder.id·131+7, tick) < drive | spaceHash(本人.id·131+7, tick) < drive（同じ形。本人ごと） |

- 抽選（spaceHash）は残した。理由：置き換えるには新しい閾値・既定値が要り、指示の止まる条件に当たる。読みの閉鎖（入力を本人の側に閉じる）は抽選と分離して実装できたので、そちらだけ実装した。抽選の置き換えは未実施。
  - 置き換えの候補の考え方（記録のみ・未実施）：drive を蓄積量として本人の記録に積み、既存の値（例：上限 0.5）を越えた時に決める形。ただし蓄積の減衰・閾値の値は既存にないため、新しい値が要る。
- B-02（共有）の rel は二人の平均のまま残っている（B-02 は範囲外）。B-04 だけが本人の側の relationTo を使う。
- B-01〜B-03、B-05（建築地の式。二人の位置と mother 優先の既存住まいを読む）、B-06（beginCrossBase が二人に basePlan を書く）、B-07（人間同士は builder が buildDwellingAt）は触っていない。
- 事実として生じる違い（評価はしない）：
  - 基準では1組1Tickに抽選は1回（builder の id）。今回は母が決めなければ父も本人の抽選をするので、1組1Tickに最大2回の抽選になる。
  - food の上限：食料値だけの場合、基準は (100+100)/400=0.5 まで、今回は 100/400=0.25 まで（相手の項が 0 のため）。
  - 相手の W4 は推量がなければ 0 の項になる。
  - 相手の住まいは、ensureBase の呼び出し時は「双方が互いを知覚」が前提（G-03）なので、相手に住まいがあれば実際には「知覚」の経路で常に使われる。
- 測定のみの欄（state.familyMeter.counts。判断へ戻さない）：
  - `拠点の決定(B-04):呼び出し:{母が決めた|父が決めた|決めなかった}`（B-04 に届いた ensureBase 1回ごと）
  - `拠点の決定(B-04):本人の判定:{体力不足|決めた|抽選外れ}`（本人ごと）
  - `拠点の決定(B-04):相手のW4:{推量を使った|推量なし（項0）}`
  - `拠点の決定(B-04):相手の住まい:{知覚|保持|読まなかった（知覚も記憶もない）|相手に住まいなし}`
- 変更ファイル: src/engine/Family.ts、scripts/emergence/baseDecideSelfStructureCheck.ts（新規）。`decidesToBuild` は構造確認から呼ぶため export。

## 2. 監査：B-04 の経路（ensureBase の B-04 部分と decidesToBuild）の読み取り箇所

### 本人の側の読み（従来どおり使ってよいとされたもの）

| 読み取り | 箇所 |
| --- | --- |
| 本人の体力 self.energy | 体力の閾値（BUILD_ENERGY）、body |
| 本人の W4 self.w[3] | w4 |
| 本人の接触の記憶（relationTo(state, self, other.id)。self.contacts を読む） | rel |
| 本人の蓄え foodHeld(self)（self.larder） | food |
| 本人の食料値 self.satiety | food |
| 本人の住まい self.dwelling（usable） | hasElsewhere |
| 本人の id | spaceHash の抽選 |
| 計 7 |  |

### 推量・知覚・記憶を経由する相手の読み

| 読み取り | 経路 |
| --- | --- |
| 相手の W4 | guessOf(self, other.id)＝本人の接触の記憶の guessW。本物の W は読まない |
| 相手の住まい（有無・usable） | perceivesPerson(self, other)（既存の視界。相手の位置を知覚の判定に使う）または remembersHomeOf(self, other.id)（本人の見えたものの記憶）の時だけ hasElsewhere に入る。事実として：`!!other.dwelling`（住まいの有無）は知覚の判定より先に評価される（Exposure.ts:238 の既存の式と同じ並び）。入る/入らないが値に効くのは知覚か保持の時だけ |
| 計 2 |  |

### 相手の本物の内部状態の直接の読み

| 読み取り | 件数 |
| --- | --- |
| 相手の体力 other.energy | 0 |
| 相手の W other.w | 0 |
| 相手の蓄え（larder） | 0 |
| 相手の食料値 other.satiety | 0 |
| 相手の側の接触の記憶（relationTo(相手→本人)） | 0 |
| 相手の id（接触の記憶・見えたものの記憶の鍵として使う） | 1（識別のみ） |

- ensureBase の B-04 部分（呼び出しの輪）が読むのは母・父の参照の順だけ（どちらの体力も比べない）。
- 範囲外として残っている二人分の読み（今回触っていない）：B-01（二人の dwelling）、B-02（二人の relationTo の平均・spaceHash）、B-03（二人の basePlan）、B-05（二人の位置・mother 優先の既存の住まい）、B-06（二人の basePlan を書く）。

## 3. 生の数字（シード1000 × 3,000 Tick、三機構すべて有効）

| 欄 | a15a2af 報告（監査に引かれた既存レポートの数。判断24より前の src） | 直近の同条件報告（2c6c896：e55a30a） | 基準 8c7373f（今回同じ環境） | 今回 037460e |
| --- | --- | --- | --- | --- |
| 伴侶の組 延べTick（意識直後） | — | 0 | 0 | 0 |
| そばにいる 延べTick | 102 | 0 | 0 | 0 |
| drive の決定回数（B-04 に届いた ensureBase の呼び出し） | 欄なし（拠点不足で懐胎が延びた 53 の内数） | 0（ensureBase の呼び出し 0） | 0（ensureBase の呼び出し 0） | 0（新しい欄「拠点の決定(B-04):呼び出し:…」の鍵が作られなかった） |
| 拠点づくりを決めた組（拠点づくりの記憶） | 1 | 0 | 0 | 0 |
| 往復を始めた | 0 | 0 | 0 | 0 |
| 拠点が整った | 0 | 0 | 0 | 0 |
| 完成した拠点 | 0 | 0 | 0 | 0 |
| 拠点不足で懐胎が延びた | 53 | 0 | 0 | 0 |
| 懐胎 延べTick | 0 | 0 | 0 | 0 |

- 基準 8c7373f の B-04 関連の欄は、世界の歩みが今回と同じ（下表）で、伴侶の組の延べTick が 0（ensureBase が呼ばれない）ことから 0。自動生成レポートの拠点づくりの節は今回（main）の数だけを出す。
- このシード・Tick 数では伴侶の組が成立していない（判断24以降、同意で成立 0）。B-04 の新しい経路は**実走0件で、構造確認（4章）でだけ確かめた**。新しい測定欄も実走では1度も数えられていない。

### 世界の集計（合否にしない。生の数）

| 出所 | 人間 | 山の民 | 海の民 | 混血出生 | 人間同士の出生 | 施設 | 住まい | 概念 試み/命名 | 裁き |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 基準 8c7373f | 0 | 33 | 73 | 0 | 0 | 23 | 0 | 394/2 | 7 |
| 今回 037460e | 0 | 33 | 73 | 0 | 0 | 23 | 0 | 394/2 | 7 |

## 4. 構造確認（強制状態。実走の事例ではない）

`npx tsx scripts/emergence/baseDecideSelfStructureCheck.ts`：不成立 0。異種の組（母＝山の民、父＝海の民、100m・晴れ）。本人＝父、3,000 Tick 分の判定の列（spaceHash は Tick ごと）を比べた。

- D1（相手の本物の内部状態を変えても本人の判定の列は同じ）：相手の W [1,1,1,1]／[-1,-1,-1,-1]、相手の体力 5／100、相手の食料値 0／100、相手の蓄え（各50、合計600）、相手の側の接触記憶（influence 1／-1）の 9 通りすべてで列が同じ（決めた 104／3,000）。成立
- D1b〜D1d（本人の側は読む）：本人の W4=1 で 167、本人→相手の接触記憶 influence 1 で 130、本人の蓄え各50・食料値0 で 202（基準 104）。成立
- D2（推量）：推量なし（相手の本物の W4=1）104、推量 W4=0（本物 1）104、推量 W4=1（本物 0）193。推量なし＝推量 W4 0 の列、推量 W4=1 で列が変わる。成立
- D3：本人の体力 29 で決めた 0。成立
- D4（相手の住まい）：知覚している相手に使える住まいあり 61（なし 104。0.6 倍が効く）。知覚せず記憶もない時は、相手の住まいの有無で列が同じ（104／104）。知覚せず見えたものの記憶に住まいがある時（remembersHomeOf=true）7、記憶なし 10（200 Tick）。成立
- D5（builder）：母の体力 90・父 40 で、母が決めず父が決めた Tick 7 に ensureBase を通すと「父が決めた」+1、二人の basePlan が書かれ、ensureBase=false。成立

### 既存の構造確認（基準 8c7373f と今回で実行。fixture は書き換えていない）

| 構造確認 | 基準の【不成立】 | 今回の【不成立】 |
| --- | --- | --- |
| familyBirthStructureCheck | 0 | 0 |
| baseBuildStructureCheck | 0 | 0 |
| mateConsentStructureCheck | 0 | 0 |
| birthFoodStructureCheck | 0 | 0 |
| familyReturnStructureCheck | 0 | 0 |
| wGuessForceStructureCheck | 0 | 0 |
| copresenceStructureCheck | 0 | 0 |
| attentionStructureCheck | 0 | 0 |
| individualStructureCheck | 1（P12） | 1（P12） |
| nearPerceivedStructureCheck | 0 | 0 |

- 基準・今回の数は lockfile なしの依存で測った。今回の側の baseDecideSelf・nearPerceived・baseBuild・familyBirth・individual は lockfile どおりの依存でも測り直し、同じ数（individual は P12 の1件）。

## 5. 未接続・失敗

- 型チェックは既存の3件で失敗（基準でも出る。今回の変更とは無関係）。
- B-04 の新しい経路は、このシード×3,000 Tick では伴侶の組が0のため実走0件（未検証）。構造確認でだけ確かめた。
- spaceHash の抽選は残した（置き換えに新しい閾値・既定値が要るため未実施）。
- builder の選び方は「母・父の順に本人の判定を見て先に決めた側」。順序は既存の関数内の母優先（shared = mb ?? fb、old の mother 優先）にそろえた。二人とも決める Tick は母が builder になる。
- 相手の蓄え・食料値は本人の知覚・記憶を通す既存の経路が見つからなかったため使っていない（項 0）。Family.readyToLeave は知覚している親の蓄えの本物の値を読む既存の経路だが、指示（相手の蓄え・食料値を直接読まない）に当たるため使っていない。
- B-01〜B-03・B-05・B-06・B-07 は範囲外として触っていない（二人分の読みは残る）。
