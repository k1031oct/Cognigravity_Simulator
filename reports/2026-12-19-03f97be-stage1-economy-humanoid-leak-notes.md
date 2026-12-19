# 第1段階の追加修正（2026-12-20 のユーザー判断）：実装の記録と生の測定（03f97be）

- 指示: Muse の指示（2026-12-20 ユーザー判断。リポジトリ内の指示書ファイルなし）。項目1（人型の全体走査を知覚に閉じる）・項目2（測定の漏れ4件を判断から切り離す）・項目3（分類Aの経済・産業の塊を1次創発へ）
- 基準コミット: 5a8cabba337e7e8d0edfad13cc655807aac2a597（指示の値と、開始時に fetch した origin/main の HEAD が一致）
- 実装コミット: 03f97bea866b4c8b9ad54cbb31166efa765d1dc4（main）
- 生の測定レポート（自動生成）: reports/2026-12-19-03f97be-stage1-economy-humanoid-leak-main-base.md（reports/latest.md にも同じ内容）。ファイル名の日付は実行環境の日付（2026-12-19 UTC）
- このファイルは、自動生成のレポートに入らない事実（開始時の確認・置き換えた項目と置き換えなかった項目・判断が読むものの前後・構造確認・未検証）を書く。評価・合否・完了判定は書かない

## 開始時の確認

- セッション開始時のブランチは claude/happy-cerf-a4du46（ccf2a6c。origin/main の祖先）。指示どおり main で作業するため、origin/main（5a8cabb）から main を作り直して作業した
- 未コミット変更なし、競合なし。基準より後の origin/main のコミットなし（PC側・AntiGravity との二重実装は見当たらない）
- 同じ内容の既存実装：なし（人型の分岐は全個体の走査のまま、traceTrigger は boolean を返し、MacroTick の一括処理と workedTicks=0 が残っていた）
- 指示どうしの関係で記録しておく事実：棚卸し（025bb89）の「過去に範囲外として名前が挙がった項目」の表では、固定の職場を「A-個体 8 に入れた」と書いているが、A-個体 8 は人型の山の民の全域走査で、職場の式の行は A-個体の表にない（JOBS の workY は A-個体 15）。今回の指示は固定の職場を経済・産業の代表例として明示しているので、項目3の対象として扱った（A-個体 15 の JOBS 表そのものは触っていない）

## 実行条件

- main、シード1000 × 3,000 Tick、三機構すべて有効（trust・returns・expectation）、新機能はすべて ON（切り替えのスイッチは置いていない）
- 基準 5a8cabb は git worktree に出し、同じ環境・同じ条件で測った（node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base 5a8cabb… --tag stage1-economy-humanoid-leak）
- 人型の基準側の数（下の表の「基準」列）は、基準の worktree で scripts/emergence/runOne.ts 1000 3000 all を別に走らせ、基準にあった測定の欄（居合わせ:未変更:人型の全体走査:…）から読んだ
- 4シード×8,000 Tick は実行していない
- 実行環境: Node v22.23.5、CPU 4、メモリ 15.7GB、並列度 2

## 変更ファイル（基準から）

- 新規: src/engine/HumanoidSense.ts、src/engine/HumanoidMeter.ts、src/engine/LeakMeter.ts、src/engine/WorkSettlement.ts、src/models/AgeRest.ts、scripts/emergence/stage1EconomySection.mjs、scripts/emergence/stage1EconomyStructureCheck.ts
- 変更: src/models/AgentBehavior.ts、src/models/HumanBehavior.ts、src/models/WorldAgent.ts、src/engine/IndustrySupplyChainEngine.ts、src/engine/TradeTrace.ts、src/engine/TradeLedger.ts、src/engine/BaseBuilding.ts、src/engine/BaseBuildMeter.ts、src/engine/WorldObjects.ts、src/engine/NativeMetabolism.ts、src/engine/Desires.ts、src/engine/space/Sight.ts、scripts/emergence/emergenceReport.mjs
- 新しい閾値・確率・全体共有の値は置いていない。新しく置いた個人の状態は WorldAgent の seekX/seekY/seekSeen（人型が知覚した海の民を最後に見た場所）、workedJob（働いたティックの職）、workSpot（野の仕事で獲れた場所の覚え）
- Sight.clearReach は既存の reachOf を霧0で呼ぶだけの関数（近くの候補を絞るため。知覚の判定は既存の sightReach／perceivesPerson）

## 型チェック・ビルド

- 型チェック（npx tsc --noEmit）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any）。範囲外
- ビルド（npx vite build）: 成功（dist/assets/index-cu7cIxkT.js 1,412.34 kB │ gzip: 459.39 kB）
- 作業の途中で pnpm install --frozen-lockfile を実行した（node_modules がなかったため。lockfile は変えていない）

## 項目1：人型の山の民の行き先を知覚に閉じる

コード事実（AgentBehavior.behaveNascentHighlander の humanoid の分岐）:

| | 基準 5a8cabb | 03f97be |
| --- | --- | --- |
| 海の民の候補 | state.agents の全員から最寄りの海の民（知覚の判定なし） | 空間の区切りの近くの者のうち、いま perceivesPerson で知覚している海の民（HumanoidSense.nearestPerceivedAbyssal） |
| 知覚できる海の民がいない時 | （区別なし。世界で最寄りの海の民の今の位置） | 知覚した海の民を最後に見た場所（seekX/Y）。着いても誰も知覚できなければ忘れる（触れる距離は既存の AWARENESS_TOUCH）。それもなければ既存の徘徊（{x: 本人のx, y: 0.5}） |
| 触れて意識が満ちる | 世界で最寄りの結節・海の民への距離 | 結節か、いま知覚している海の民への距離（最後に見た場所は触れる相手ではない） |
| 主（awareOf） | 意識が満ちたティックの全体走査の目標 | 触れていた、いま知覚している海の民か結節（近いほう） |
| 潮珀の結節 | 全結節の距離 | 変えていない（場所。既存の知覚の定義に結節の大きさがなく、置くには新しい値が要るため） |

- 世界で最寄りの結節・海の民の走査は、既存の接触の測定（AwakeningMeter）のために HumanoidMeter.nearForMeter に残した（測定のみ。判断へは戻していない）

実走（シード1000 × 3,000 Tick）:

| カウンタ | 基準 5a8cabb（基準の欄） | 03f97be |
| --- | --- | --- |
| 海の民を目標にした Tick | 893（うち知覚できていなかった＝知覚外の現在位置を使用 137） | 知覚できた海の民を目標にした 718 |
| 知覚外の現在位置を使った | 137 | 実走0件（経路上0。下の構造確認 P1・P6） |
| 最後に見た場所へ向かった | （経路なし） | 実走0件（未検証。結節が常にあり、結節が選ばれた。構造確認 P2） |
| 徘徊に落ちた | （経路なし） | 実走0件（未検証。構造確認 P1） |
| 潮珀の結節を目標にした | （欄なし） | 6,702 |
| 主：海の民 | 10（全て知覚できていた） | 14（知覚した相手 14、知覚していない相手 0） |
| 主：結節 | 203（awk:意識が満ちた:記憶対象:場所（結節）） | 199 |

## 項目2：測定の漏れ4経路を判断から切り離す

| 経路 | 基準 5a8cabb のコード事実 | 03f97be | 実走 | 構造確認 |
| --- | --- | --- | --- | --- |
| traceTrigger | TradeTrace.traceTrigger が条件を評価して boolean を返し、TradeLedger.processLedgers（個人 :328・領域 :375）がその戻り値で交渉を始めていた | traceTrigger は void（数えるだけ）。ready は TradeLedger が本人の ledger（個人）・住人の ledger の合計（領域）から計算し、測定へ渡す。条件の値は同じ | 引き金を引いた 0件（個人・領域とも。実走0件（未検証）） | Q1（ソース） |
| dyingOfAge | 測定器 BaseBuildMeter.dyingOfAge を BaseBuilding.ableToHaul（拠点づくりの往復の判断）が読んでいた | 本人の体の判定 models/AgeRest.headingToRest に移し、判断（BaseBuilding）と測定（BaseBuildMeter.whyNotAdvanced）がそれぞれ読む。BaseBuilding は測定器から bump（書き込み）と whyNotAdvanced（測定の理由付け）だけを使う | 老いで動けないとした 0件（実走0件（未検証）） | Q2（ソース） |
| crystallizeLegend の戻り値 | Renown が年代記の項目 id を obj.chronicleId に入れ、WorldObjects.pickUpObjects が chronicleId があれば reportDeed の重みを2・物語のある文面にしていた | 拾い手本人が物語を覚えているか（Renown.knowsStoryOf）に替えた。renownOf>0 の側は情報の塊なので残した。chronicleId は測定（「年代記に記された物だが…物語なしとした」）にだけ読む | 拾った 0件（実走0件（未検証）） | Q3（強制：chronicleId あり・名声0・拾い手は知らない → 物語なしで語った +1） |
| speciesTraits.eaten | NativeMetabolism.feedSelf が統計カウンタの前後差を「食べた量」として返し、Desires.forageForSelf がそれで分岐していた | feedSelf は本人がこの食事で口にした量（eatSeaBiomass の戻り値、feedHighlander が社会の食べ物・霧・鉱物・潮珀の量を足して返す。suckMineral も量を返す）を返す。統計カウンタは記録のまま残した | 食べた 59・食べなかった 24 | Q4（強制：eaten=1e300 でも戻り値 0.036 >0。以前の前後差なら0）、Q5（ソース） |

- 判断が測定値を読んだ件数：4経路ともコード上の経路がない（構造確認 Q1〜Q5）。実走で通った判断は自立欲の食事だけで、残る3経路の判断は実走0件
- 残っている、測定以外の記録を読む箇所（今回の4経路の外。変えていない）: WorldObjects の遺物の lore に年代記の artifactLore を入れる（文面のみ、判断の読み手なし）、物の終わりの世界ログを chronicleId で出す（表示のみ）

## 項目3：経済・産業の塊（棚卸し 025bb89 の A-経済・産業 1〜22 と固定の職場）

### 置き換えた項目と、判断・量が読むものの前後

| 項目 | 基準 5a8cabb で読んでいたもの | 03f97be で読むもの |
| --- | --- | --- |
| A-経済 3 runPrimaryIndustry | MacroTick（10 Tick）ごとに世界が全働き手を回す。量は本人の workedTicks（窓の中で最大4ティック分）×開発度。伐採・漁の副産物は harvestProduct を全帯域で呼んでいた | 本人がその Tick に仕事場で働き、働いたティックが一巡り分（OwnedStock.workShare の満と同じ ECOLOGY_MACRO_TICK×0.4＝4）たまった時だけ、その場で仕上げる（WorkSettlement.roundReady）。伐採・漁の副産物は本人の今いる位置から手の届く帯域（Harvesting.reachableBands）からだけ採る。養殖の潮珀は世界の開発度を読んだまま（A-経済1 を置き換えていないため） |
| A-経済 4 runSecondaryIndustry | MacroTick ごとの一括 | 同じく本人の一巡りの仕上げの時。読むのは手元の原料・値段の覚え・手元の売れ残り（従来どおり） |
| A-経済 5 runTertiaryIndustry | MacroTick ごとの一括（workedTicks>0 の本人） | 本人の一巡りの仕上げの時、その場の距離 deedSee の内の働き手へ（受け手の選び方・知覚の判定なしは変えていない） |
| A-経済 6 workedTicks の一斉リセット | MacroTick ごとに全働き手を0 | 世界のリセットはない。仕上げた本人の分だけ ROUND_WORK_TICKS を減らす（WorkSettlement.closeRound）。職が変わると、前の職の働いたティックは新しい職に数えない（WorkSettlement.countWorkTick。markWork の中） |
| 固定の職場（野の仕事） | x＝homeX+((id%7)−3)×120m、y＝JOBS の workY | 本人が働いて獲れた場所の覚え（workSpot。獲れた巡りで覚え、獲れなかった巡りで忘れる）。覚えがなければ住まいのx・職の帯域 workY（基点）。id の式は使わない |
| 固定の職場（昼の集まり場 spotC：酒場・語り・番頭と、職場でない日常） | 集まり場+((id%5)−2)×40m | 集まり場そのもの |

- 世界側の集計・一括処理の実行件数（実走、3,000 Tick）：MacroTick の一次〜三次の一括 0（経路なし）、workedTicks の一斉リセット 0（経路なし）。残る世界側の処理は下の「置き換えなかった項目」の 1・2（土地の開発度の更新 300 回、土地ごとの労働力の合算 2,950 Tick）
- 本人の一巡りの仕上げ（実走）：farmer 96、fisher_hunter 51、miner 94、minter 33、salt_scraper 83（miner・salt_scraper は産業の仕上げがない職で、数えて減らすだけ）
- 仕上げが読む情報の内訳（実走、延べ）：本人の働いたティック 357、本人の位置から手の届く帯域 51、手元の原料 33、量に読む情報なし（farmer）96、仕上げのない職 177。値段の覚え・その場の働き手（artisan 等・酒場等）の仕上げは実走0件（未検証）
- 固定職場の式決定（id の式）：0（経路なし。構造確認 R5・R6）。延べ Tick：野の仕事 基点 242・覚え 738、獲れて覚えた 166、獲れず忘れた 実走0件（未検証）、昼の集まり場（日常）428、酒場・語り・番頭の集まり場 実走0件（未検証）
- 置き換えに伴って変わる振る舞い（コード事実。値は変えていない）：10 Tick の窓ごとの上限（最大4ティック分）がなくなったので、長く働く本人は一巡りを何度も仕上げる。窓の途中で切り捨てられていた働きは次の巡りへ持ち越す。三次産業の効果は仕上げごとに出る

### 置き換えなかった項目と理由

| 項目 | 理由 |
| --- | --- |
| 1 updateDevelopment＋countJobLabor（世界で一つの開発度） | 区画ごとの土地の状態がなく、置き換えには新しい土地の状態が要る。2 の分け前の式・3 の養殖と一体。実行件数は測定に出した（300） |
| 2 deliverWorkerFood の土地の合算と分け前 | 1 と一体（cultivated の式が開発度と同じ土地の労働力の合計を読む）。実行件数を測定に出した（2,950 Tick） |
| 7 商人の交換（相手の同意なし・固定値） | 相手側の売る判断（Trade の交渉）とつなぐ必要があり、Trade・取引台帳と一体。実走で商人の交換 0・相手なし 0 |
| 8 非人間の食料職の種族分岐・nativeWayScore | 食べられる物を身体の性質として持たせる置き換えで、個体モデルの塊と一体 |
| 9 家庭の塩漬け（毎 Tick 自動） | 本人が塩漬けを選ぶ判断を新しく置く必要があり、手間・塩・時間の値を決めると新しい値になる |
| 10 familyNeed・childHungry | 今回入れないことに明示（指示5） |
| 11 lastFedHumans | 読み手が脅威（ThreatSystem）。脅威・空間の塊 |
| 12 settleSavingsDay・13 processUnsold・16 processLedgers の一斉減衰 | tick%40 の一斉実行を本人ごとの日の区切りにするには、時刻つきの記憶を読む時に薄れさせる形への変更が要り、W・値段・取引の覚えの読み手が多い。次の段階でまとめて扱う方が壊れにくいと判断した事実だけを記す |
| 14 destroyHeld | 呼び出し元が抗争（ConflictAndCommunityEngine）。社会・組織の塊 |
| 15 buyFeast | 呼び出し元が祭り（Gatherings）。社会・組織の塊 |
| 17〜22 協定・交渉・領域の締め出し・取引台帳の継承 | 領域・統治・関係値と一体（社会・組織の塊）。22 の継承は今回入れないことに明示（指示5）。17 の引き金の条件そのもの（領域の合計）は変えず、項目2の測定の分離だけをした |
| 固定の職場（工房 bench の「集まり場+50m」） | 工房の営みの場所（noteActivity）がその場で施設（工房）として結晶するので、場所を変えると施設の結晶の場所（Venues。社会・組織の塊）が変わる。実走で延べ 891 Tick 使われた（式のまま） |
| 固定の職場（見回り patrol の 集まり場±sin(tick)） | 傭兵・衛兵の見回りの道筋で、治安（社会・組織の塊）と一体。実走0件（傭兵がいなかった） |

## 構造確認（強制した状態。実走の事例ではない）：scripts/emergence/stage1EconomyStructureCheck.ts

```
P1. 知覚外の海の民（950m、知覚=false）・記憶なし・結節なし：行き先 (0.500,0.500)、海の民の位置 (0.656,0.550) 成立
P2. 知覚外の海の民・最後に見た場所 (0.450,0.600)：行き先 (0.450,0.600) 成立
P3. 知覚できる海の民（190m、知覚=true）：行き先＝海の民の位置 true、最後に見た場所の更新 true 成立
P4. 触れる距離の内（421m）だが知覚できない海の民（霧1）：意識 0.99・主 null 成立
P5. 触れる距離の内で知覚できる海の民（知覚=true）：主 {"kind":"abyssal","id":2}、「人型:主:海の民:知覚した相手」+1 成立
P6. ソース：人型の分岐の判断に state.agents の走査がない（測定の nearForMeter は別ファイル） 成立
Q1. 交渉の引き金：traceTrigger は void（戻り値なし）、TradeLedger は ready を本人・住人の覚えから計算して渡す 成立
Q2. 老い：BaseBuilding は測定器から dyingOfAge を読まず、本人の体の AgeRest.headingToRest を読む（測定器も同じ関数を読む） 成立
Q3. 年代記の記録あり・名声0・拾い手は物語を知らない：拾った=true、物語なしとして語った +1 成立
Q4. eaten=1e300 に強制：feedSelf の戻り値 0.0360（食料値 20.0→21.5）。以前の前後差なら 0 になる 成立
Q5. ソース：feedSelf は speciesTraits.eaten を読まない 成立
R1. ソース：workedTicks を世界が一斉に0にする処理がない・MacroTick の後に産業の一括処理がない 成立
R2. MacroTick の Tick：W1 workedTicks 3→3（塩貨 +0.00）、W2 4→0（塩貨 +0.90） 成立
R3. MacroTick でない Tick（tick%10=1）：W1 が仕上げた 塩貨 +0.90、workedTicks 0 成立
R4. 仕事場にいない Tick：塩貨 +0.00、workedTicks 4 成立
R5. 野の仕事の職場：id 3 と 4 の基点 (0.4,0.4) と (0.4,0.4)、覚えのある W2 は (0.41,0.42) 成立
R6. ソース：id から作る職場の式（id % 7・id % 5）が HumanBehavior にない 成立
```

- 構造確認のために behaveNascentHighlander を export した（振る舞いは変えていない）

### 既存の配線（指示4）の構造確認を走らせ直した結果

| スクリプト | 03f97be | 基準 5a8cabb |
| --- | --- | --- |
| perceptionClosureStructureCheck | 不成立 0 | 基準では走らせていない |
| copresenceStructureCheck | 不成立 0 | 基準では走らせていない |
| threatSideStructureCheck | 不成立 0 | 基準では走らせていない |
| childStayStructureCheck・familyBirthStructureCheck | 不成立 0 | 基準では走らせていない |
| familyReturnStructureCheck | 不成立 0（「6b. care 不成立の夜」は行の文言で、判定は成立） | 同じ |
| socialRemainderStructureCheck | B1・B3 の2行が不成立 | 基準でも同じ2行が不成立（前回レポートの「音の接続による」） |

- 材運びの fallback A、社会側の直接座標書き込み、居合わせの関係記憶、共同体・親族・記録・護衛、働けない子・親の帰還・母の位置での出生のコードは触っていない

## 人口・出生・伴侶・仕事など（シード1000 × 3,000 Tick。数字は合否にしない）

| 欄 | 基準 5a8cabb | 03f97be |
| --- | --- | --- |
| 人間／山の民／海の民（終了時） | 1／32／79 | 2／33／81 |
| 人間の最多 | 8 | 3 |
| 文明紀の終わり | 1 | 1 |
| 混血出生／人間同士の出生 | 23／1 | 15／0 |
| 施設／住まい | 11／5 | 17／6 |
| 裁き | 1 | 3 |

- 伴侶の組・懐胎・脅威の数・死因（03f97be）は自動生成レポートの「人口・出生・死因・伴侶・懐胎・脅威」の表：人間の死因 age 12・wound 1、伴侶の組（終了時）2、懐胎中 0、脅威 10、出生（Family）15
- 仕事・売上・交換（03f97be）：終了時の職 minter 16・weaponsmith 1・salt_scraper 37・miner 12、技能の対価あり 81.0、市の反復 149、商人の交換 0、保存の同意 0、一巡り（WorkReturns）1,325
- 基準と今回の差（人間の最多 8→3、混血出生 23→15 など）が、項目1・2・3のどれから来たかは分けて測っていない：未分離

## 未検証・未接続・失敗

- 実走0件（未検証）：人型の「最後に見た場所へ」「徘徊」（結節が常にあった）、交渉の引き金（個人・領域）、拠点づくりの老い、拾った物の物語の全分岐、野の仕事の「獲れず忘れた」、酒場・語り・番頭の職場、見回り、工房の結晶した工房、二次産業の artisan・apothecary・weaponsmith と三次産業の仕上げ
- 未接続（今回の範囲外として残したもの）：人型の結節の知覚、三次産業の受け手の知覚の判定（距離 deedSee のまま）、上の「置き換えなかった項目」
- 失敗：型チェックの既存3件（基準と同じ）。それ以外のコマンドの失敗はなし
