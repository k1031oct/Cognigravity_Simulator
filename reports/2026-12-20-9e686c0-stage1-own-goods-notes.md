# 第1段階の追加修正（2026-12-20）：職→品の固定表を、本人の作った・売った履歴から決まる形へ（9e686c0）の記録と生の測定

- 指示: Muse の指示（2026-12-20 ユーザー判断。リポジトリ内の指示書ファイルなし）。残りの設計判断項目の6番目「職→品の固定表を本人の作った・売った履歴から決まる形へ置き換える」（新しい設計を伴う作業として許可）。基本原則「社会は人物から、物理現象は空間から」
- 基準コミット: 53573481ae13e0201aba539bafcd14debc5f357f（指示の値と、開始時に fetch した origin/main の HEAD が一致）
- 実装コミット（main）: 9e686c09b202081e350257fefaf753006bd37576
- 生の測定レポート（自動生成）: reports/2026-12-20-9e686c0-stage1-own-goods-main-base.md（reports/latest.md も同じ内容）。「指示書:」の行はスクリプトの既定の文面で、今回の指示ファイルではない
- このファイルには、自動生成のレポートに入らない事実（開始時の確認・設計・洗い出し・構造確認・未検証・未分離・質問）を書く。評価・合否・完了判定は書かない

## 開始時の確認

- セッション開始時のブランチは claude/happy-cerf-63d0za（ccf2a6c）。ルーチンと指示の指定に従い、origin/main（5357348）から main を作って作業した
- 未コミット変更なし、競合なし。同じ内容の既存実装：なし（5357348 では src/data/jobProducts.ts の JOB_PRODUCT を JobAssignment・JobDemand・Trade が読んでいた）。origin に main 以外の新しいコミットはなく、PC側・AntiGravity との二重実装は見当たらない
- node_modules がなかったので pnpm install --frozen-lockfile を実行した（lockfile は変わっていない）

## 実行条件

- main、シード1000 × 3,000 Tick、三機構すべて有効、新機能はすべて ON（切り替えのスイッチは置いていない）
- 測定: node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base 5357348 --tag stage1-own-goods（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
- 構造確認: npx tsx scripts/emergence/ownGoodsStructureCheck.ts（新規）。既存の構造確認6本（placeCapacity・kirimizuPlaces・oneJudgment・mateConsent・wInference・individual）も走らせた（下の「5.」）
- 4シード×8,000 Tick は実行していない。値の調整・見た目の確認はしていない
- 実行環境: Node v22.23.5、CPU 4、並列度 2

## 変更ファイル（基準から）

- src/engine/OwnGoods.ts（新規）：本人の作った・売った品の履歴（記録・読み・測定の欄）
- src/models/WorldAgent.ts：ownGoods（既定は空＝作った・売った品なし）
- src/engine/WorkRounds.ts：finishProduction・producedLot で作った記録を書く
- src/engine/Trade.ts：noteDeal で売り手の売った記録を書く。processUnsold の売れ残りの返し先を本人の履歴へ。JOB_PRODUCT の読み込みを削除
- src/engine/JobAssignment.ts：priceHope を本人の履歴へ（export にした。構造確認から呼ぶため）。測定のみの noteReviewGoods
- src/engine/JobDemand.ts：producerJob を聞き手本人の履歴へ。表の逆引きと gear→artisan の固定を削除
- src/engine/Skills.ts：noteSale の品→技能の固定対応（GOODS_SKILL・FOOD_SKILLS）を売り手本人の作った記録へ
- src/data/jobProducts.ts：削除（読み手がなくなったため）
- scripts/emergence：ownGoodsTrack.ts・ownGoodsSection.mjs・ownGoodsStructureCheck.ts（新規）、runOne.ts（result.ownGoods）、emergenceReport.mjs（節の接続）

## 型チェック・ビルド（9e686c0）

- 型チェック（npx tsc --noEmit）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any）。範囲外
- ビルド（npx vite build）: 成功（dist/assets/index-Bm99lA10.js 1,456.20 kB │ gzip: 474.62 kB）

## 1. 設計（選んだ形と理由）

### 1-1. 固定表を読む経路の洗い出しと置き換え先

| 読み手（基準 5357348） | 基準の判断 | 置き換え先（9e686c0） | 履歴がない時 |
| --- | --- | --- | --- |
| JobAssignment.priceHope | 職 j の表の品の値段の覚え（ownPriceSignal）の平均。表に品のない職は1 | 本人が働き方 j で作った・売った品（OwnGoods.ownKindsUnder）の値段の覚えの平均 | 1（表に品のない職と同じ既定。品を仮定しない） |
| JobDemand.producerJob（tellWant から） | 聞き手の職の表にその品があれば聞き手の職、なければ表全体を走査して品→職を逆引き、gear は artisan に固定 | 聞き手本人の、その品を作った・売った記録の働き方（職の働き方だけ）。今の職で作った・売った記録があれば今の職、なければいちばん最近の記録の職（OwnGoods.ownWorkFor） | null（作り手としない。需要の記憶を書かない） |
| Trade.processUnsold | 売れ残った品が今の職の表にあれば、今の職の実績へ noteMiss | 本人がその品を作った・売った働き方（ownWorkFor。技能も含む）の実績へ noteMiss | 返さない |
| Skills.noteSale（GOODS_SKILL・FOOD_SKILLS。含めた） | 売った品→技能の固定対応（食料は今の職が食料の職ならその職、でなければ食料の職のうち習熟の最も高いもの。原料・品は固定の職。手袋は工房の職の名でも） | 売り手本人の作った記録の働き方（ownWorkFor、作った記録だけ）。運び売りの食料（trip carry・caravan）は従来どおり carry | 技能へ数えない（基準でも「作った技能が分からなければ数えない」の規則があった） |
| Carrying.ts:235 | 注釈に名前が出るだけ（基準ですでに表を読んでいない） | 変更なし | — |

- Skills の固定対応を含めた理由：売れた代金を「それを作った技能」の稼ぎに数える判断で、その技能を品の種類から固定で引いていた（品→職の表と同じ形）。稼ぎは WorkReturns の実績（noteIncome）と技能の recentEarn に入り、職の見直し（JobAssignment）と呼び名（relabel）に戻る。「何を作る人か」を本人の作ったことで決める今回の原則に当たるので含めた。作った記録だけを見る（売っただけの品の代金は、作った技能が分からないので数えない）
- 洗い出しで見つけたが今回の対象に含めなかった固定の対応（質問として残す）：
  - Trade.usesRaw（職→その職が使う原料。売らずに残す判断）：作る品ではなく使う原料の表なので、指示の「職→品」には当たらないと読んで触っていない
  - JobDemand.seenJobSignals の職ごとの式（fisher_hunter・farmer…の需要の重み。food の圧・道具の必要など）と JobAssignment.FOOD_JOBS・ABYSSAL_OWN_FOOD_JOBS：職の需要の見込みの式で、品の表を読む経路ではない。触っていない
  - 各生産の経路（IndustrySupplyChainEngine・HumanBehavior・Harvesting）が「この職ならこの品を作る」として巡りを開く処理：作る行為そのもので、今回の履歴はそこで書かれる側。触っていない

### 1-2. 履歴の置き場と積む時点

- 既存の記録を先に検討した：
  - 技能（skills：level・uses・earned・recentUse・recentEarn）：技能ごとで、品の種類を持たない。品を区別できないので足りない
  - 仕事の一巡り（workRound・workLots）：品と技能を持つが、結末が出れば消える（最大6件）。「作ったことがある」を残せない
  - 売買の記録（TradeLedger の recordTrade・priceSeen・lastSoldTick・rawOutlets）：TradeLedger は相手ごとの記録で器から押し出される、priceSeen は値段の覚えで売ったかどうかを持たない、rawOutlets は原料の売り先だけ
  - よって最小の記録を新しく置いた：WorldAgent.ownGoods（OwnGoods.OwnGood の配列）
- 1件の中身：品の欄（WorkRounds.OutKind。手袋と歯車は同じ「細工物 wares」の欄で、手元の在庫も売る時もこの欄）、働き方（作った巡りの技能／売った時の本人の職。無職で売れば null）、作った量の累計、売れた回数の累計、売れた時の品の名（細工物を手袋・歯車のどちらとして売ったか）、最後に作った・売った場所 x・y と時刻 t（rawOutlets・ownWants と同じ持ち方）
- 積む時点：作った＝WorkRounds.finishProduction（作った量0の巡りは書かない）と producedLot（一度に作り終えた品）。売った＝Trade.noteDeal の売り手（売り買いが成った時）。他人の履歴・世界の集計・職の名からは書かない
- 交換（Trade の交換・dispose 'traded'）・自分で使った・渡した品は「売った」に入れていない（指示の「作った・売った」に合わせた。質問として残す）
- 価格の見込み（priceHope）で、細工物の欄を売ったことがなければ手袋・歯車の両方の値段の覚えを使う（WorkRounds.outKindOf の逆。手元の欄の表し方の対応で、職の表ではない）

### 1-3. 減衰・忘却：しない

- 似た記録の持ち方：技能の level・uses・earned は減衰しない（「習熟は職を替えても残る」）。recentUse・recentEarn だけが1生活日に0.8へ減る。接触の記憶や rawOutlets・需要の記憶は相手・場所の新しさの覚えで、古くなる
- 「その人が作った・売ったことがある」は技能の習熟と同じ本人の事実なので、技能の level・uses・earned に揃えて減衰させない形を選んだ。新しさは t（最後の時刻）で持ち、今の職で作った記録がない時に「いちばん最近の記録の働き方」を選ぶのに使う
- 件数の上限は置かない：1件は品の欄×働き方の組で、品の欄11種×働き方の数で閉じる（終了時の実走では全員で18件）
- 新しい値：なし

## 2. 構造確認（強制した状態。実走の事例ではない）

npx tsx scripts/emergence/ownGoodsStructureCheck.ts の出力そのまま：

```
G0. src/data/jobProducts.ts がない：成立
G0. src のコード（注釈を除く）で JOB_PRODUCT／jobProducts／GOODS_SKILL／FOOD_SKILLS を読む行：0 件 成立
G0. （参考）注釈の中にだけ名前が残る行：1 件
    src/engine/Carrying.ts:235: // 相手の職の名（JOB_PRODUCT の表）では選ばない。何の荷を持っているかは、着いて尋ねて分かる（2026-12-20 その12 A-個体 15）
G0. Trade.noteDeal が売り手の履歴を書く（noteSoldGood）：成立
G0. WorkRounds.finishProduction が作った履歴を書く（noteMadeGood）：成立
G0. WorkRounds.producedLot が作った履歴を書く（noteMadeGood）：成立
G0. JobDemand.producerJob が聞き手本人の履歴（ownWorkFor）だけで決める：成立
G1. 履歴のない人（職 farmer。作った・売った記録なし）
  履歴：0 件、food を作った・売った：false 成立
  farmer の品（ownKindsUnder）：[]、見込みの倍率 priceHope(farmer)＝1 成立
  尋ねられた food：需要の記憶 0 件（作り手にならない） 成立
  売れ残り（tools 3）：farmer の実績の miss 0→0、artisan 0（どこへも返さない） 成立
  food を売った代金1：farmer の稼ぎ 0（作った記録がないので数えない） 成立
G2. 職の名（farmer）と違う品を作った人（artisan の巡りで tools を2作った）
  履歴：[{"out":"tools","job":"artisan","made":2,"sold":0}]
  tool はその人の品：true、food は：false 成立
  artisan の品：[tool]、priceHope(artisan)＝0.9747（ownPriceSignal(tool)＝0.9747）、farmer の品：[] 成立
  尋ねられた tool・food：需要の記憶 [{"job":"artisan","kind":"tool"}]（tool は artisan、food は作り手にならない） 成立
  作り手の働き方 ownWorkFor(tool)＝artisan（今の職は farmer） 成立
  tool を売った代金1：artisan の稼ぎ 1、farmer 0 成立
  売れ残り（tools 3）：artisan の実績の miss 0→1.0000、farmer 0 成立
G3. 売っただけの人（職 forester。表の品は materials・reeds。herbs を売った）
  履歴：[{"out":"herbs","job":"forester","made":0,"sold":1,"soldKinds":["herbs"]}]
  herbs はその人の品：true、materials は：false 成立
  forester の品：[herbs] 成立
  尋ねられた herbs・materials：需要の記憶 [{"job":"forester","kind":"herbs"}] 成立
  herbs を売った代金1：forester の稼ぎ 0（作った記録がないので技能へ数えない） 成立
G4. 一巡りの作り終え（finishProduction）
  作った量0の巡り：履歴 0 件 成立
  作った量1.5の巡り：履歴 [{"out":"food","job":"fisher_hunter","made":1.5}] 成立

全項目 成立
```

- G1：作ったことのない品はその人の品にならない（職 farmer でも food は品でない）。履歴のない人は品なし
- G2：作った品は職の名と違ってもその人の品になる（職 farmer で tools を作った人の tool は artisan の品）
- G3：売った品は職の名と違ってもその人の品になる（職 forester で herbs を売った人。作り手は forester）
- G4：作った量0の巡りは書かず、作った量のある巡りは書く
- 構造確認では Trade.noteDeal そのものは通していない（非公開の関数）。noteDeal が noteSoldGood を呼ぶことはソースの文字列で確かめ（G0）、noteSoldGood は直接呼んだ

## 3. 測定（シード1000×3,000 Tick。数字は合否にしない）

### 3-1. 履歴から決まること（実行全体。生レポートの「本人の作った・売った品の履歴」節と同じ値）

| 欄（接頭辞「本人の品:」を除く） | 件数 | 実走／構造確認 |
| --- | --- | --- |
| 記録:作った:rawShiohaku | 99 | 実走 |
| 記録:作った（それ以外の品） | 0（実走0件・未検証） | — |
| 記録:売った:food | 77 | 実走 |
| 記録:売った:rawShiohaku | 2 | 実走 |
| 見直し:履歴の品で見込みが決まった（人） | 1,476 | 実走 |
| 見直し:履歴なし（どの働き方にも品を仮定しない） | 17,411 | 実走 |
| 見直し:履歴の品で見込みが決まった働き方（件） | 1,497 | 実走 |
| 見直し:うち今の職でない働き方（件） | 1,314 | 実走 |
| 尋ねられた品:聞き手の履歴で作り手と決まった | 7 | 実走 |
| 尋ねられた品:聞き手の履歴で作り手と決まった（今の職と違う働き方） | 8 | 実走 |
| 尋ねられた品:聞き手に履歴なし（作り手としない） | 2,094 | 実走 |
| 売れ残り:履歴の働き方の実績へ返した | 16 | 実走 |
| 売れ残り:履歴の働き方の実績へ返した（今の職と違う働き方） | 119 | 実走 |
| 売れ残り:履歴なし（どの働き方の実績へも返さない） | 681 | 実走 |
| 売上:作った履歴の技能へ数えた | 0（実走0件・未検証） | 構造確認 G2 だけ |
| 売上:作った履歴の技能へ数えた（今の職と違う働き方） | 0（実走0件・未検証） | 構造確認 G2 だけ |
| 売上:作った履歴なし（技能へ数えない） | 79 | 実走 |
| 固定表を読む経路 | 0 行 | 構造確認 G0 |

- 「本人の履歴で品が決まった件数」に当たる欄：見直し 1,476 人・1,497 働き方、尋ねられた品 15、売れ残り 135、売上 0
- 「履歴が無く品なしとされた件数」に当たる欄：見直し 17,411、尋ねられた品 2,094、売れ残り 681、売上 79
- 「見直し」の欄は見直しの日ごとの延べ（同じ人を何度も数える）

### 3-2. 終了時の履歴（生きている社会の担い手。人間は0人）

| 種族 | 人数 | 履歴あり | 履歴なし（品なし） | 職あり | 職ありで履歴なし |
| --- | --- | --- | --- | --- | --- |
| 海の民 | 82 | 9 | 73 | 40 | 33 |
| 山の民 | 30 | 9 | 21 | 13 | 8 |

- 記録18件：作っただけ9（rawShiohaku、作った量の計80.17）、売っただけ9（food、売れた回数の計11）、両方0。記録の働き方が今の職と違う件数14
- 職の名と履歴の品の食い違い（基準の表の写しと比べる。測定のみ）：表に品のある職に就いている人13人のうち、表の品を一つも作った・売ったことがない人13人、表にない品を作った・売ったことがある人0人。表に品のない職に就いていて履歴のある人12人（終了時の職は salt_scraper 28・minter 12・miner 13）

### 3-3. 人口・出生・死因・伴侶・懐胎・脅威・文明紀・仕事（今回 9e686c0。基準 5357348 は同じ環境で測った主要数字の表、それ以外の基準の値は 0f8685f のレポート。0f8685f と 5357348 の src は同じ）

| 項目 | 基準 | 今回 |
| --- | --- | --- |
| 人間（終了時）／人間の最多 | 0／0 | 0／0 |
| 山の民／海の民（終了時） | 33／78 | 33／82 |
| 出生（Family）・混血出生・人間同士の出生 | 0・0・0 | 0・0・0 |
| 人間の死因 | 0 | 0 |
| 伴侶の組（終了時）・懐胎中の個体 | 0・0 | 0・0 |
| 脅威の数（終了時） | 11（0f8685f のレポート） | 13 |
| 文明紀の終わり（世界の終わり） | 0 | 0 |
| 施設 | 20 | 27 |
| 概念 試み/命名 | 441/5 | 465/8 |
| 裁き | 19 | 17 |
| 職（終了時の人数） | salt_scraper 29、minter 15、artisan 4、miner 16（0f8685f のレポート） | salt_scraper 28、minter 12、miner 13 |
| 技能の対価あり（計） | 42（0f8685f のレポート） | 20 |
| 市の反復（market） | 136（0f8685f のレポート） | 79 |
| 商人が交換した／交換相手なし／保存の同意 | 0／0／0（0f8685f のレポート） | 0／0／0 |
| 一巡り（WorkReturns） | 1,295（0f8685f のレポート） | 1,333 |

- 山の民・海の民の死、脅威の現れた数・傷・狩りなどの詳細は生レポートの各節にある

## 4. 因果の推測（事実と推測を分けて書く。合否・良し悪しは書かない）

- 事実：実走では人間が0人で、「作った」の記録は rawShiohaku（miner の一巡り。山の民・海の民）だけ、「売った」は food 77・rawShiohaku 2。売れた food 77件はどれも売り手の作った記録がなかった（売上:作った履歴なし 79 のうち）
- 推測：海・山の民が売った food は職の一巡りで作った食料ではない（自分の暮らしで得た食料）。基準ではこの代金が FOOD_SKILLS の固定対応で食料の職の稼ぎに数えられていたが、今回は作った記録がないので技能へ数えない
- 事実：基準より市の反復（136→79）・技能の対価あり（42→20）が少なく、終了時に artisan に就いた人がいない（基準 4人）
- 推測：基準では artisan の priceHope を表の品（tool・gloves）の値段の覚えで出し、尋ねられた品の作り手を表の逆引きで決めていた。今回は作った・売った記録のない人に品を仮定しないので、それらの見込みと需要の記憶が働かない。どの読み手の置き換えがどれだけ効いたか（priceHope・producerJob・processUnsold・noteSale の4つ）は分けて測っていないので **未分離**
- 「売れ残り：今の職と違う働き方 119」は、売った記録（food）を無職のとき・別の職のときに付けた人が、のちに別の職になった時の数として現れている（記録の働き方が今の職と違う件数 14 と同じ向きの事実）

## 5. 既存の配線を戻していないことの確認

- 既存の構造確認：placeCapacity 不成立0、kirimizuPlaces 不成立0、oneJudgment 不成立0、mateConsent 不成立0、wInference 不成立0、individual 不成立1（P12：霧0で知覚した受け手の W が動かない）。individual の P12 は基準 5357348 でも同じく不成立1（基準の worktree で確かめた）。今回の変更から来たものではない
- 今回触っていない：採掘（世界の鉱脈数を見ない）、結節・砂絵の場所ごとの容量、霧水の場所ごとの在庫、decideTarget、伴侶成立の相互同意、言動からの W の推量

## 6. 未接続・未検証・質問

- 実走0件（未検証）：記録:作った の rawShiohaku 以外の品、売上:作った履歴の技能へ数えた（2欄）。人間0人のため、人間の職の一巡り（食料・細工・武器・霧水）の作った記録は実走では1件も書かれていない
- 未分離：上の 4. の基準との差を4つの読み手へ割り振ること
- 質問（触っていない）：
  1. 交換（物々交換）で手放した品を「売った」に入れるか（今回は入れていない）
  2. Trade.usesRaw（職→使う原料）、JobDemand.seenJobSignals の職ごとの需要の式、FOOD_JOBS は今回の「職→品」に当たるか
  3. 売っただけで作った記録のない品の代金を、どの技能の稼ぎにも数えない形でよいか（基準の FOOD_SKILLS の「習熟の最も高い食料の職」の規則はなくなった）
  4. 範囲外として指示された ConflictAndCommunityEngine.tryMiningSkirmish の「鉱夫の数 ÷ 世界の結節の総数」と、場所ごとの容量に populationFactor を掛けた写し（砂絵28・結節165）は変更していない（指示どおり質問として残す）
- 測定の欄の場所：src/engine/OwnGoods.noteOwnGoods（FamilyMeter.bumpFamily、接頭辞「本人の品:」）、JobAssignment.noteReviewGoods、JobDemand.producerJob、Trade.processUnsold、Skills.noteSale。生レポートの節の欄の名前はこの文字列そのまま
